import { describe, expect, it } from 'vitest';
import {
  CACHE_HIT_RATIO,
  METERLINE_COMMITTED_DISCOUNT_RATE,
  calculateAuditReport,
  computeBaseMonthlyCost,
  computeBatchSavings,
  computeCachingSavings,
  optimizeWorkloadLine,
} from '../src/lib/costEngine.js';
import { MODEL_BY_ID } from '../src/lib/pricingCatalog.js';

describe('TokenAudit deterministic cost engine', () => {
  it('calculates exact baseline monthly cost from published per-token prices', () => {
    const gpt4o = MODEL_BY_ID['openai:gpt-4o'];
    // 100k req * 2k in = 200M * $2.50/M = $500; 100k * 500 out = 50M * $10/M = $500
    const cost = computeBaseMonthlyCost(gpt4o, 100_000, 2000, 500);
    expect(cost).toBeCloseTo(1000, 6);

    const opus = MODEL_BY_ID['anthropic:claude-opus-4-1'];
    // 10k * 1k in = 10M * $15 = $150; 10k * 1k out = 10M * $75 = $750
    expect(computeBaseMonthlyCost(opus, 10_000, 1000, 1000)).toBeCloseTo(900, 6);
  });

  it('proves levers are never double-counted (exact waterfall conservation invariant)', () => {
    const line = {
      id: 'w_no_double_count',
      label: 'Support Bot on Claude Opus',
      provider: 'anthropic',
      modelId: 'anthropic:claude-opus-4-1',
      requestsPerMonth: 50_000,
      avgInputTokens: 3000,
      avgOutputTokens: 500,
      taskType: 'chat',
      qualityRequirement: 'good_enough',
      repeatedPrefixShare: 0.7,
      batchableShare: 0.4,
    };

    const res = optimizeWorkloadLine(line);

    const sumOfSelfServeLevers =
      res.downgradeSavings +
      res.cachingSavings +
      res.batchSavings +
      res.routingSavings;

    expect(sumOfSelfServeLevers + res.optimizedMonthlyCost).toBeCloseTo(
      res.currentMonthlyCost,
      6,
    );
    expect(res.optimizedMonthlyCost).toBeGreaterThanOrEqual(0);
    expect(sumOfSelfServeLevers).toBeLessThanOrEqual(res.currentMonthlyCost);

    const replacedOpusCaching = computeCachingSavings(
      MODEL_BY_ID['anthropic:claude-opus-4-1'],
      line.requestsPerMonth,
      line.avgInputTokens,
      line.repeatedPrefixShare,
    ).savings;
    expect(res.cachingSavings).toBeLessThan(replacedOpusCaching);

    expect(res.committedCapacitySavings).toBeCloseTo(
      res.optimizedMonthlyCost * METERLINE_COMMITTED_DISCOUNT_RATE,
      6,
    );
    expect(res.meterlineMonthlyCost + res.committedCapacitySavings).toBeCloseTo(
      res.optimizedMonthlyCost,
      6,
    );
  });

  it('respects must_stay_frontier quality guardrails and never downgrades below Tier 3', () => {
    const line = {
      id: 'w_frontier_code',
      label: 'Complex Code Review',
      provider: 'anthropic',
      modelId: 'anthropic:claude-opus-4-1',
      requestsPerMonth: 25_000,
      avgInputTokens: 4000,
      avgOutputTokens: 1000,
      taskType: 'code_generation',
      qualityRequirement: 'must_stay_frontier',
      repeatedPrefixShare: 0.5,
      batchableShare: 0,
    };

    const res = optimizeWorkloadLine(line);
    expect(res.recommendedModel.taskTiers.code_generation).toBe(3);
    expect(res.downgradeSavings).toBeGreaterThan(0);
  });

  it('enforces provider minimum prefix token thresholds and Anthropic 1.25x cache write surcharge', () => {
    const sonnet = MODEL_BY_ID['anthropic:claude-sonnet-4'];

    const belowMin = computeCachingSavings(sonnet, 50_000, 2000, 0.25);
    expect(belowMin.savings).toBe(0);

    const aboveMin = computeCachingSavings(sonnet, 50_000, 2000, 0.75);
    const expected =
      75 * sonnet.inputPerMillion -
      75 *
        (CACHE_HIT_RATIO * sonnet.caching.readPerMillion +
          (1 - CACHE_HIT_RATIO) * sonnet.caching.writePerMillion);
    expect(aboveMin.savings).toBeCloseTo(expected, 6);
  });

  it('applies batch discount strictly on post-caching spend and returns $0 when unsupported', () => {
    const gpt41 = MODEL_BY_ID['openai:gpt-4.1'];
    const batchSupported = computeBatchSavings(gpt41, 400, 0.5);
    expect(batchSupported.savings).toBeCloseTo(100, 6);

    const deepseek = MODEL_BY_ID['deepseek:deepseek-chat'];
    const batchUnsupported = computeBatchSavings(deepseek, 400, 1.0);
    expect(batchUnsupported.savings).toBe(0);
  });

  it('does not apply complexity routing when line already targets cheapest_that_works', () => {
    const line = {
      id: 'w_cheapest',
      label: 'Bulk Tagging',
      provider: 'openai',
      modelId: 'openai:gpt-4o',
      requestsPerMonth: 100_000,
      avgInputTokens: 400,
      avgOutputTokens: 40,
      taskType: 'classification_extraction',
      qualityRequirement: 'cheapest_that_works',
      repeatedPrefixShare: 0,
      batchableShare: 1,
    };

    const res = optimizeWorkloadLine(line);
    expect(res.routingSavings).toBe(0);
    expect(res.routingSmallModel).toBeNull();
  });

  it('honestly classifies already-efficient (<$50/mo) and high-savings (>$1,000/mo) stacks', () => {
    const leanReport = calculateAuditReport([
      {
        id: 'lean_1',
        label: 'Lean Small Classifier',
        provider: 'groq',
        modelId: 'groq:llama-3.1-8b-instant',
        requestsPerMonth: 50_000,
        avgInputTokens: 300,
        avgOutputTokens: 40,
        taskType: 'classification_extraction',
        qualityRequirement: 'cheapest_that_works',
        repeatedPrefixShare: 0,
        batchableShare: 0,
      },
    ]);
    expect(leanReport.savingsTier).toBe('already_efficient');
    expect(leanReport.selfServeMonthlySavings).toBeLessThan(50);

    const heavyReport = calculateAuditReport([
      {
        id: 'heavy_1',
        label: 'High-Volume GPT-4o Support',
        provider: 'openai',
        modelId: 'openai:gpt-4o',
        requestsPerMonth: 250_000,
        avgInputTokens: 2500,
        avgOutputTokens: 450,
        taskType: 'chat',
        qualityRequirement: 'good_enough',
        repeatedPrefixShare: 0.6,
        batchableShare: 0,
      },
    ]);
    expect(heavyReport.savingsTier).toBe('high_savings');
    expect(heavyReport.selfServeMonthlySavings).toBeGreaterThan(1000);
    expect(heavyReport.selfServeAnnualSavings).toBeCloseTo(
      heavyReport.selfServeMonthlySavings * 12,
      5,
    );
  });

  it('produces three distinct model comparison options per workload line', () => {
    const res = optimizeWorkloadLine({
      id: 'w_compare',
      label: 'RAG Knowledge Bot',
      provider: 'openai',
      modelId: 'openai:gpt-4.1',
      requestsPerMonth: 80_000,
      avgInputTokens: 2800,
      avgOutputTokens: 350,
      taskType: 'rag_qa',
      qualityRequirement: 'good_enough',
      repeatedPrefixShare: 0.5,
      batchableShare: 0,
    });

    expect(res.topOptions).toHaveLength(3);
    const uniqueIds = new Set(res.topOptions.map((o) => o.modelId));
    expect(uniqueIds.size).toBe(3);
    expect(res.topOptions.some((o) => o.isRecommended)).toBe(true);
  });

  it('classifies a $300/mo already-optimized stack as already_efficient even though Meterline 20% exceeds $50', () => {
    const leanHighVolume = calculateAuditReport([
      {
        id: 'lean_300',
        label: 'Already-Optimized Llama 8B Classifier',
        provider: 'groq',
        modelId: 'groq:llama-3.1-8b-instant',
        requestsPerMonth: 5_000_000,
        avgInputTokens: 1000,
        avgOutputTokens: 125,
        taskType: 'classification_extraction',
        qualityRequirement: 'cheapest_that_works',
        repeatedPrefixShare: 0,
        batchableShare: 0,
      },
    ]);
    expect(leanHighVolume.currentMonthlySpend).toBeCloseTo(300, 4);
    expect(leanHighVolume.selfServeMonthlySavings).toBe(0);
    expect(leanHighVolume.committedMonthlySavings).toBeCloseTo(60, 4);
    expect(leanHighVolume.savingsTier).toBe('already_efficient');
  });
});
