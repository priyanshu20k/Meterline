# LLM Intake Prompts & Schema

Plain-English workload parsing (`POST /api/intake` in `server/intake.js`) is the only place in the app that calls an LLM. All pricing rates, quality tier lookups, and waterfall savings run deterministically in `src/lib/costEngine.js`.

## Model & Config

- **Model:** `gemini-3.5-flash-lite` (called server-side via `@google/genai`)
- **Thinking config:** `ThinkingLevel.MINIMAL` (keeps response times around 1 to 2 seconds)
- **Output mode:** `responseMimeType: "application/json"` with `responseSchema` (`Type.OBJECT`)
- **Timeout:** `15,000 ms` (`Promise.race`)
- **Validation:** Every response is re-validated with Zod (`src/lib/intakeSchema.js`) and checked against `MODEL_BY_ID` before being sent to the browser.

## Full System Prompt

```text
You are a workload parser for TokenAudit by Meterline.
Turn the user's plain-English description of their LLM API usage into a strict JSON object with 1 to 8 workload lines.

Rules:
1. Never calculate prices, costs, or savings. Output workload parameters only.
2. Map any mentioned model to the closest valid modelId from this exact list:
   [Generated at startup from MODEL_CATALOG: all 19 "provider:model" IDs with provider name and size tier]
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
9. Return strictly valid JSON matching the schema.
```

## User Prompt Template

```text
Extract structured LLM workload lines from this description:

{{userDescription}}
```

## Output Schema (Zod)

```js
export const ExtractedWorkloadLineSchema = z.object({
  label: z.string().trim().min(1).max(80),
  provider: z.enum(['openai', 'anthropic', 'google', 'mistral', 'deepseek', 'groq']),
  modelId: z.string().trim().min(1).max(80), // checked against MODEL_BY_ID
  requestsPerMonth: z.number().finite().min(1).max(1_000_000_000),
  avgInputTokens: z.number().finite().min(10).max(500_000),
  avgOutputTokens: z.number().finite().min(5).max(100_000),
  taskType: z.enum([
    'chat',
    'classification_extraction',
    'summarisation',
    'code_generation',
    'rag_qa',
    'agentic_multistep',
  ]),
  qualityRequirement: z.enum([
    'must_stay_frontier',
    'good_enough',
    'cheapest_that_works',
  ]),
  repeatedPrefixShare: z.number().finite().min(0).max(0.95),
  batchableShare: z.number().finite().min(0).max(1),
  inferredFields: z.array(z.string().max(40)).max(12).default([]),
  inferenceNote: z.string().max(240).optional(),
});
```

## Why It Is Written This Way

1. **Injecting `MODEL_CATALOG` dynamically:** Keeps the prompt synced with the catalog so the parser outputs exact IDs like `openai:gpt-4o` instead of vague names like `"GPT-4"`.
2. **Baseline token ranges per task:** Without rough ranges, the same prompt produced anywhere from `150` to `15,000` input tokens across retries. Giving sensible defaults keeps estimates steady.
3. **Explicit `inferredFields` list:** Lets the UI highlight every guessed number so users review assumptions before any cost math runs.

## Early Failure Cases and Fixes

- **Test input that broke v1:** `"We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets."`
- **Problem 1 (unknown or blank model IDs):** The first prompt only named the six providers, so the model returned `"gpt-4-turbo"` for the chat line and `""` for the nightly tagging line because no model was mentioned there. Both failed the catalog check.
  - **Fix:** Embedded the exact 19 catalog IDs in the system prompt, added alias examples (`"GPT-4" -> "openai:gpt-4o"`), and told it to default omitted models to `"openai:gpt-4o"` while adding `"modelId"` to `inferredFields`.
- **Problem 2 (percentages instead of decimals):** Early outputs returned `repeatedPrefixShare: 65` and `batchableShare: 100` instead of `0.65` and `1.0`, failing Zod's `<= 0.95` and `<= 1.0` rules.
  - **Fix:** Stated `(0.0 to 0.95)` and `(0.0 to 1.0)` in both the prompt and the schema descriptions, and added a regression test in `tests/intakeValidation.test.js`.
