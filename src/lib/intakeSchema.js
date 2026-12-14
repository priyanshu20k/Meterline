import { z } from 'zod';
import { MODEL_BY_ID, MODEL_CATALOG } from './pricingCatalog.js';

export const MAX_PLAIN_ENGLISH_LENGTH = 1500;

export const ProviderIdSchema = z.enum([
  'openai',
  'anthropic',
  'google',
  'mistral',
  'deepseek',
  'groq',
]);

export const TaskTypeSchema = z.enum([
  'chat',
  'classification_extraction',
  'summarisation',
  'code_generation',
  'rag_qa',
  'agentic_multistep',
]);

export const QualityRequirementSchema = z.enum([
  'must_stay_frontier',
  'good_enough',
  'cheapest_that_works',
]);

export const ExtractedWorkloadLineSchema = z.object({
  label: z.string().trim().min(1).max(80),
  provider: ProviderIdSchema,
  modelId: z.string().trim().min(1).max(80),
  requestsPerMonth: z.number().finite().min(1).max(1_000_000_000),
  avgInputTokens: z.number().finite().min(10).max(500_000),
  avgOutputTokens: z.number().finite().min(5).max(100_000),
  taskType: TaskTypeSchema,
  qualityRequirement: QualityRequirementSchema,
  repeatedPrefixShare: z.number().finite().min(0).max(0.95),
  batchableShare: z.number().finite().min(0).max(1),
  inferredFields: z.array(z.string().max(40)).max(12).default([]),
  inferenceNote: z.string().max(240).optional(),
});

export const IntakeResponseSchema = z.object({
  lines: z.array(ExtractedWorkloadLineSchema).min(1).max(8),
});

export const WorkloadLineInputSchema = z.object({
  id: z.string().min(1).max(64),
  label: z.string().trim().min(1).max(80),
  provider: ProviderIdSchema,
  modelId: z.string().refine((id) => Boolean(MODEL_BY_ID[id]), {
    message: 'Unknown model ID',
  }),
  requestsPerMonth: z.number().finite().min(1).max(1_000_000_000),
  avgInputTokens: z.number().finite().min(10).max(500_000),
  avgOutputTokens: z.number().finite().min(5).max(100_000),
  taskType: TaskTypeSchema,
  qualityRequirement: QualityRequirementSchema,
  repeatedPrefixShare: z.number().finite().min(0).max(0.95),
  batchableShare: z.number().finite().min(0).max(1),
  inferredFields: z.array(z.string().max(40)).max(12).optional(),
  inferenceNote: z.string().max(240).optional(),
});

export const SaveReportRequestSchema = z.object({
  lines: z.array(WorkloadLineInputSchema).min(1).max(12),
});

export const LeadCaptureSchema = z.object({
  email: z.string().trim().email('Please enter a valid work email').max(160),
  companyName: z.string().trim().max(120).optional().default(''),
  role: z.string().trim().max(80).optional().default(''),
  monthlySpendBand: z
    .enum(['under_500', '500_to_2k', '2k_to_10k', '10k_to_50k', 'over_50k'])
    .optional(),
  captureType: z.enum(['save_report', 'book_call', 'price_alert']),
  reportId: z.string().trim().min(4).max(40),
});

export function validateAndNormalizeIntakeJson(rawText) {
  let parsed;
  try {
    const cleaned = rawText
      .trim()
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/\s*```$/i, '');
    parsed = JSON.parse(cleaned);
  } catch {
    return {
      ok: false,
      error: 'The AI returned malformed JSON. Please use the manual form below.',
    };
  }

  const check = IntakeResponseSchema.safeParse(parsed);
  if (!check.success) {
    const issue = check.error.issues[0];
    return {
      ok: false,
      error: `Extracted workload failed schema validation (${issue?.path.join('.') || 'root'}: ${issue?.message || 'invalid format'}).`,
    };
  }

  const lines = [];

  for (let i = 0; i < check.data.lines.length; i++) {
    const item = check.data.lines[i];
    let model = MODEL_BY_ID[item.modelId];
    if (!model) {
      const lower = item.modelId.toLowerCase();
      model = MODEL_CATALOG.find(
        (m) =>
          m.id.toLowerCase() === lower ||
          m.id.split(':')[1]?.toLowerCase() === lower ||
          m.name.toLowerCase() === lower,
      );
    }

    if (!model) {
      return {
        ok: false,
        error: `AI returned an unsupported model "${item.modelId}". Please edit or enter it manually.`,
      };
    }

    lines.push({
      id: `intake_${Date.now()}_${i}`,
      label: item.label,
      provider: model.provider,
      modelId: model.id,
      requestsPerMonth: Math.round(item.requestsPerMonth),
      avgInputTokens: Math.round(item.avgInputTokens),
      avgOutputTokens: Math.round(item.avgOutputTokens),
      taskType: item.taskType,
      qualityRequirement: item.qualityRequirement,
      repeatedPrefixShare: Number(item.repeatedPrefixShare.toFixed(2)),
      batchableShare: Number(item.batchableShare.toFixed(2)),
      inferredFields: item.inferredFields,
      inferenceNote: item.inferenceNote,
    });
  }

  return { ok: true, lines };
}

export function parseUsageCsvToWorkloadLines(csvText) {
  const trimmed = csvText.trim();
  if (!trimmed) {
    return { ok: false, error: 'CSV file is empty.' };
  }

  const rows = trimmed.split(/\r?\n/).filter((r) => r.trim().length > 0);
  if (rows.length < 2) {
    return { ok: false, error: 'CSV must include a header row and at least one data row.' };
  }

  const headers = rows[0]
    .split(',')
    .map((h) => h.trim().replace(/^"|"$/g, '').toLowerCase());

  const modelIdx = headers.findIndex((h) =>
    ['model', 'snapshot_id', 'model_name', 'model_id'].includes(h),
  );
  const reqIdx = headers.findIndex((h) =>
    ['n_requests', 'requests', 'request_count', 'num_requests'].includes(h),
  );
  const inIdx = headers.findIndex((h) =>
    [
      'n_context_tokens_total',
      'input_tokens',
      'prompt_tokens',
      'context_tokens',
      'input_tokens_total',
    ].includes(h),
  );
  const outIdx = headers.findIndex((h) =>
    [
      'n_generated_tokens_total',
      'output_tokens',
      'completion_tokens',
      'generated_tokens',
      'output_tokens_total',
    ].includes(h),
  );

  if (modelIdx === -1 || inIdx === -1 || outIdx === -1) {
    return {
      ok: false,
      error:
        'Missing required CSV columns (model/snapshot_id, input_tokens/n_context_tokens_total, output_tokens/n_generated_tokens_total).',
    };
  }

  const byModel = new Map();
  let rowsProcessed = 0;

  for (let i = 1; i < rows.length; i++) {
    const cols = rows[i].split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
    const rawModel = (cols[modelIdx] ?? '').toLowerCase();
    if (!rawModel) continue;

    const requests = reqIdx >= 0 ? Math.max(1, Number(cols[reqIdx]) || 1) : 1000;
    const inTokens = Math.max(0, Number(cols[inIdx]) || 0);
    const outTokens = Math.max(0, Number(cols[outIdx]) || 0);
    if (inTokens === 0 && outTokens === 0) continue;

    const matched = matchCsvModel(rawModel);
    const current = byModel.get(matched.id) ?? {
      provider: matched.provider,
      modelId: matched.id,
      displayName: matched.name,
      requests: 0,
      inTokens: 0,
      outTokens: 0,
    };

    current.requests += requests;
    current.inTokens += inTokens;
    current.outTokens += outTokens;
    byModel.set(matched.id, current);
    rowsProcessed++;
  }

  if (byModel.size === 0) {
    return { ok: false, error: 'No valid token usage rows found in the CSV.' };
  }

  const lines = Array.from(byModel.values()).map((entry, idx) => ({
    id: `csv_${Date.now()}_${idx}`,
    label: `${entry.displayName} (CSV Import)`,
    provider: entry.provider,
    modelId: entry.modelId,
    requestsPerMonth: Math.max(1, Math.round(entry.requests)),
    avgInputTokens: Math.max(10, Math.round(entry.inTokens / entry.requests)),
    avgOutputTokens: Math.max(5, Math.round(entry.outTokens / entry.requests)),
    taskType: 'chat',
    qualityRequirement: 'good_enough',
    repeatedPrefixShare: 0.25,
    batchableShare: 0,
    inferredFields: ['taskType', 'qualityRequirement', 'repeatedPrefixShare', 'batchableShare'],
    inferenceNote: 'Imported token totals from console CSV. Check task type and caching share.',
  }));

  return { ok: true, lines, rowsProcessed };
}

function matchCsvModel(raw) {
  if (raw.includes('gpt-4.1-nano')) return MODEL_BY_ID['openai:gpt-4.1-nano'];
  if (raw.includes('gpt-4.1-mini') || raw.includes('gpt-4o-mini'))
    return MODEL_BY_ID['openai:gpt-4.1-mini'];
  if (raw.includes('gpt-4.1')) return MODEL_BY_ID['openai:gpt-4.1'];
  if (raw.includes('gpt-4')) return MODEL_BY_ID['openai:gpt-4o'];
  if (raw.includes('opus')) return MODEL_BY_ID['anthropic:claude-opus-4-1'];
  if (raw.includes('haiku')) return MODEL_BY_ID['anthropic:claude-3-5-haiku'];
  if (raw.includes('sonnet') || raw.includes('claude'))
    return MODEL_BY_ID['anthropic:claude-sonnet-4'];
  if (raw.includes('flash-lite')) return MODEL_BY_ID['google:gemini-2.5-flash-lite'];
  if (raw.includes('flash')) return MODEL_BY_ID['google:gemini-2.5-flash'];
  if (raw.includes('gemini')) return MODEL_BY_ID['google:gemini-2.5-pro'];
  if (raw.includes('mistral-small')) return MODEL_BY_ID['mistral:mistral-small-latest'];
  if (raw.includes('mistral-medium')) return MODEL_BY_ID['mistral:mistral-medium-latest'];
  if (raw.includes('mistral')) return MODEL_BY_ID['mistral:mistral-large-latest'];
  if (raw.includes('deepseek-r1') || raw.includes('reasoner'))
    return MODEL_BY_ID['deepseek:deepseek-reasoner'];
  if (raw.includes('deepseek')) return MODEL_BY_ID['deepseek:deepseek-chat'];
  if (raw.includes('8b')) return MODEL_BY_ID['groq:llama-3.1-8b-instant'];
  if (raw.includes('scout')) return MODEL_BY_ID['groq:llama-4-scout-17b-16e'];
  if (raw.includes('llama')) return MODEL_BY_ID['groq:llama-3.3-70b-versatile'];
  return MODEL_BY_ID['openai:gpt-4o'];
}
