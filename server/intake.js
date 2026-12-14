import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { MODEL_CATALOG } from '../src/lib/pricingCatalog.js';
import { validateAndNormalizeIntakeJson } from '../src/lib/intakeSchema.js';

export const INTAKE_MODEL = 'gemini-3.5-flash-lite';
export const INTAKE_TIMEOUT_MS = 15_000;
export const DAILY_SPEND_CAP_USD = 2.5;
export const DAILY_CALL_CAP = 1500;
export const FALLBACK_ESTIMATED_COST_PER_CALL_USD = 0.002;

const MODEL_LIST_FOR_PROMPT = MODEL_CATALOG.map(
  (m) => `${m.id} (${m.providerName} - ${m.name}, ${m.sizeTier})`,
).join('\n');

export const INTAKE_SYSTEM_PROMPT = `You are a workload parser for TokenAudit by Meterline.
Turn the user's plain-English description of their LLM API usage into a strict JSON object with 1 to 8 workload lines.

Rules:
1. Never calculate prices, costs, or savings. Output workload parameters only.
2. Map any mentioned model to the closest valid modelId from this exact list:
${MODEL_LIST_FOR_PROMPT}
   - Examples: "GPT-4" or "GPT-4o" -> "openai:gpt-4o"; "GPT-4.1" -> "openai:gpt-4.1"; "Claude Sonnet" -> "anthropic:claude-sonnet-4"; "Claude Opus" -> "anthropic:claude-opus-4-1"; "Gemini Pro" -> "google:gemini-2.5-pro"; "Llama 70B" -> "groq:llama-3.3-70b-versatile".
   - If a line omits the model, default to "openai:gpt-4o" and add "modelId" to inferredFields.
3. Convert daily, weekly, or yearly counts into monthly requestsPerMonth (for example, "2k/day" -> 60000). Mention your volume assumption briefly in inferenceNote if ambiguous.
4. Estimate reasonable avgInputTokens and avgOutputTokens when not stated:
   - Short classification/tagging: ~400 in / 50 out
   - Support chat with long system prompt: ~2200 in / 350 out
   - Document summarisation: ~4000 in / 450 out
   - RAG / Q&A: ~3000 in / 400 out
   - Code generation: ~2500 in / 900 out
   - Agentic multi-step: ~3500 in / 700 out
5. repeatedPrefixShare (0.0 to 0.95): if they mention a long system prompt, shared context, or few-shot examples, use 0.50 to 0.75. Otherwise use 0.20 and add "repeatedPrefixShare" to inferredFields.
6. batchableShare (0.0 to 1.0): if they mention nightly, cron, offline, backfill, or batch jobs, use 0.90 to 1.0. For live interactive chat, use 0.0.
7. qualityRequirement:
   - "must_stay_frontier" when they ask for top accuracy, complex reasoning, or flagship only.
   - "cheapest_that_works" for simple tagging, routing, or bulk classification.
   - "good_enough" otherwise.
8. Put every field you estimated inside "inferredFields" using these exact keys: ["modelId", "requestsPerMonth", "avgInputTokens", "avgOutputTokens", "taskType", "qualityRequirement", "repeatedPrefixShare", "batchableShare"].
9. Return strictly valid JSON matching the schema.`;

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export async function extractWorkloadFromPlainEnglish(description) {
  const start = Date.now();
  const ai = getGeminiClient();

  const request = ai.models.generateContent({
    model: INTAKE_MODEL,
    contents: `Extract structured LLM workload lines from this description:\n\n${description}`,
    config: {
      systemInstruction: INTAKE_SYSTEM_PROMPT,
      thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          lines: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                label: { type: Type.STRING, description: 'Short name for this workload line.' },
                provider: {
                  type: Type.STRING,
                  description: 'One of: openai, anthropic, google, mistral, deepseek, groq.',
                },
                modelId: {
                  type: Type.STRING,
                  description: 'Exact catalog model ID like openai:gpt-4o.',
                },
                requestsPerMonth: { type: Type.NUMBER, description: 'Estimated monthly requests.' },
                avgInputTokens: { type: Type.NUMBER, description: 'Average input tokens per request.' },
                avgOutputTokens: { type: Type.NUMBER, description: 'Average output tokens per request.' },
                taskType: {
                  type: Type.STRING,
                  description:
                    'One of: chat, classification_extraction, summarisation, code_generation, rag_qa, agentic_multistep.',
                },
                qualityRequirement: {
                  type: Type.STRING,
                  description: 'One of: must_stay_frontier, good_enough, cheapest_that_works.',
                },
                repeatedPrefixShare: {
                  type: Type.NUMBER,
                  description: 'Share of input tokens that repeat across calls (0 to 0.95).',
                },
                batchableShare: {
                  type: Type.NUMBER,
                  description: 'Share of calls that can wait up to 24h (0 to 1.0).',
                },
                inferredFields: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: 'Field names that were estimated instead of explicitly stated.',
                },
                inferenceNote: {
                  type: Type.STRING,
                  description: 'Short note explaining key assumptions.',
                },
              },
              required: [
                'label',
                'provider',
                'modelId',
                'requestsPerMonth',
                'avgInputTokens',
                'avgOutputTokens',
                'taskType',
                'qualityRequirement',
                'repeatedPrefixShare',
                'batchableShare',
                'inferredFields',
              ],
            },
          },
        },
        required: ['lines'],
      },
    },
  });

  const timeout = new Promise((_, reject) => {
    setTimeout(() => reject(new Error('INTAKE_TIMEOUT')), INTAKE_TIMEOUT_MS);
  });

  const response = await Promise.race([request, timeout]);
  const rawText = response.text ?? '';

  const promptTokens = response.usageMetadata?.promptTokenCount ?? 600;
  const outputTokens = response.usageMetadata?.candidatesTokenCount ?? 500;
  const estimatedCostUsd = Math.max(
    0.0002,
    (promptTokens / 1_000_000) * 0.3 + (outputTokens / 1_000_000) * 2.5,
  );

  const validated = validateAndNormalizeIntakeJson(rawText);
  if (!validated.ok) {
    throw new Error(`VALIDATION_FAILED:${validated.error}`);
  }

  return {
    lines: validated.lines,
    estimatedCostUsd,
    latencyMs: Date.now() - start,
  };
}