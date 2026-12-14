import { describe, expect, it } from 'vitest';
import {
  parseUsageCsvToWorkloadLines,
  validateAndNormalizeIntakeJson,
} from '../src/lib/intakeSchema.js';

describe('LLM intake schema validation & CSV import', () => {
  it('accepts valid structured LLM JSON output and preserves inferred field markers', () => {
    const validPayload = JSON.stringify({
      lines: [
        {
          label: 'Customer Support Bot',
          provider: 'openai',
          modelId: 'openai:gpt-4o',
          requestsPerMonth: 40000,
          avgInputTokens: 2200,
          avgOutputTokens: 350,
          taskType: 'chat',
          qualityRequirement: 'good_enough',
          repeatedPrefixShare: 0.65,
          batchableShare: 0,
          inferredFields: ['avgInputTokens', 'avgOutputTokens', 'repeatedPrefixShare'],
          inferenceNote: 'Estimated 2,200 input tokens due to long system prompt.',
        },
        {
          label: 'Nightly Ticket Tagging',
          provider: 'openai',
          modelId: 'openai:gpt-4o',
          requestsPerMonth: 200000,
          avgInputTokens: 450,
          avgOutputTokens: 45,
          taskType: 'classification_extraction',
          qualityRequirement: 'cheapest_that_works',
          repeatedPrefixShare: 0.25,
          batchableShare: 1,
          inferredFields: ['modelId', 'avgInputTokens', 'avgOutputTokens'],
        },
      ],
    });

    const result = validateAndNormalizeIntakeJson(validPayload);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.lines).toHaveLength(2);
      expect(result.lines[0].modelId).toBe('openai:gpt-4o');
      expect(result.lines[0].inferredFields).toContain('avgInputTokens');
      expect(result.lines[1].batchableShare).toBe(1);
    }
  });

  it('rejects malformed or non-JSON LLM output so the UI falls back to the manual form', () => {
    const brokenOutput = 'Sure! Here is your workload: GPT-4o with 40k chats per month.';
    const result = validateAndNormalizeIntakeJson(brokenOutput);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.toLowerCase()).toContain('malformed json');
    }
  });

  it('rejects JSON that violates schema constraints or hallucinates unknown model IDs', () => {
    const outOfRange = JSON.stringify({
      lines: [
        {
          label: 'Bad Line',
          provider: 'openai',
          modelId: 'openai:gpt-4o',
          requestsPerMonth: -500,
          avgInputTokens: 1000,
          avgOutputTokens: 200,
          taskType: 'chat',
          qualityRequirement: 'good_enough',
          repeatedPrefixShare: 1.5,
          batchableShare: 0,
          inferredFields: [],
        },
      ],
    });
    expect(validateAndNormalizeIntakeJson(outOfRange).ok).toBe(false);

    const hallucinatedModel = JSON.stringify({
      lines: [
        {
          label: 'Fake Model Line',
          provider: 'openai',
          modelId: 'openai:gpt-99-ultra-imaginary',
          requestsPerMonth: 10000,
          avgInputTokens: 1000,
          avgOutputTokens: 200,
          taskType: 'chat',
          qualityRequirement: 'good_enough',
          repeatedPrefixShare: 0.2,
          batchableShare: 0,
          inferredFields: [],
        },
      ],
    });
    const res = validateAndNormalizeIntakeJson(hallucinatedModel);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.toLowerCase()).toContain('unsupported model');
    }
  });

  it('deterministically parses OpenAI/Anthropic console usage CSV exports', () => {
    const csv = `model,n_requests,n_context_tokens_total,n_generated_tokens_total
gpt-4o,10000,20000000,5000000
claude-sonnet-4,5000,15000000,2500000`;

    const parsed = parseUsageCsvToWorkloadLines(csv);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.rowsProcessed).toBe(2);
      expect(parsed.lines).toHaveLength(2);
      expect(parsed.lines[0].modelId).toBe('openai:gpt-4o');
      expect(parsed.lines[0].avgInputTokens).toBe(2000);
      expect(parsed.lines[0].avgOutputTokens).toBe(500);
      expect(parsed.lines[1].modelId).toBe('anthropic:claude-sonnet-4');
    }
  });
});
