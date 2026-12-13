import {
  CAPABILITY_TIER_LABELS,
  MODEL_CATALOG,
  QUALITY_REQUIREMENT_META,
  TASK_TYPE_META,
  getModelOrDefault,
} from './pricingCatalog.js';

export const METERLINE_COMMITTED_DISCOUNT_RATE = 0.2;

// Assume 95% cache hits and 5% writes/refreshes so Anthropic's 1.25x write cost is counted fairly
export const CACHE_HIT_RATIO = 0.95;

export function computeBaseMonthlyCost(
  model,
  requestsPerMonth,
  avgInputTokens,
  avgOutputTokens,
) {
  const reqs = Math.max(0, requestsPerMonth);
  const inputCost = ((reqs * Math.max(0, avgInputTokens)) / 1_000_000) * model.inputPerMillion;
  const outputCost = ((reqs * Math.max(0, avgOutputTokens)) / 1_000_000) * model.outputPerMillion;
  return inputCost + outputCost;
}

export function computeCachingSavings(
  model,
  requestsPerMonth,
  avgInputTokens,
  repeatedPrefixShare,
) {
  const share = Math.min(0.95, Math.max(0, repeatedPrefixShare));
  if (share <= 0 || requestsPerMonth <= 0 || avgInputTokens <= 0) {
    return { savings: 0, note: 'No repeated prefix set for prompt caching.' };
  }

  if (!model.caching.supported) {
    return {
      savings: 0,
      note: `${model.name} does not offer a native prompt caching discount.`,
    };
  }

  const prefixTokens = avgInputTokens * share;
  if (prefixTokens < model.caching.minPrefixTokens) {
    return {
      savings: 0,
      note: `Repeated prefix (~${Math.round(prefixTokens)} tok) is below ${model.providerName}'s ${model.caching.minPrefixTokens.toLocaleString()}-token minimum.`,
    };
  }

  const repeatedMillions = (requestsPerMonth * prefixTokens) / 1_000_000;
  const uncachedCost = repeatedMillions * model.inputPerMillion;
  const cachedCost =
    repeatedMillions *
    (CACHE_HIT_RATIO * model.caching.readPerMillion +
      (1 - CACHE_HIT_RATIO) * model.caching.writePerMillion);

  const savings = Math.max(0, uncachedCost - cachedCost);
  const pct = uncachedCost > 0 ? Math.round((savings / uncachedCost) * 100) : 0;

  return {
    savings,
    note: `Caches ~${Math.round(prefixTokens).toLocaleString()} prefix tokens/req (${pct}% net prefix savings on ${model.name} at 95% hit rate).`,
  };
}

export function computeBatchSavings(model, postCachingMonthlyCost, batchableShare) {
  const share = Math.min(1, Math.max(0, batchableShare));
  if (share <= 0 || postCachingMonthlyCost <= 0) {
    return { savings: 0, note: 'Real-time workload (0% marked as 24h batch-tolerant).' };
  }

  if (!model.batch.supported || model.batch.discountRate <= 0) {
    return {
      savings: 0,
      note: `${model.name} does not offer a 24h Batch API discount.`,
    };
  }

  const savings = postCachingMonthlyCost * share * model.batch.discountRate;
  return {
    savings,
    note: `${Math.round(share * 100)}% of traffic moved to ${model.providerName}'s 24h Batch API (${Math.round(model.batch.discountRate * 100)}% off post-cache spend).`,
  };
}

function getEffectiveSelfServeCost(model, line) {
  const base = computeBaseMonthlyCost(
    model,
    line.requestsPerMonth,
    line.avgInputTokens,
    line.avgOutputTokens,
  );
  const cache = computeCachingSavings(
    model,
    line.requestsPerMonth,
    line.avgInputTokens,
    line.repeatedPrefixShare,
  );
  const afterCache = Math.max(0, base - cache.savings);
  const batch = computeBatchSavings(model, afterCache, line.batchableShare);
  return Math.max(0, afterCache - batch.savings);
}

// Strict waterfall order: Downgrade -> Caching -> Batch -> Routing -> Meterline (-20%).
// Each step runs on the remaining spend from the previous step so nothing is double-counted.
export function optimizeWorkloadLine(line) {
  const currentModel = getModelOrDefault(line.modelId);
  const minTier = QUALITY_REQUIREMENT_META[line.qualityRequirement].minTier;
  const taskMeta = TASK_TYPE_META[line.taskType];

  const currentMonthlyCost = computeBaseMonthlyCost(
    currentModel,
    line.requestsPerMonth,
    line.avgInputTokens,
    line.avgOutputTokens,
  );

  const qualifying = MODEL_CATALOG.filter((m) => m.taskTiers[line.taskType] >= minTier).sort(
    (a, b) => {
      const effDiff = getEffectiveSelfServeCost(a, line) - getEffectiveSelfServeCost(b, line);
      if (Math.abs(effDiff) > 0.01) return effDiff;
      return (
        computeBaseMonthlyCost(a, line.requestsPerMonth, line.avgInputTokens, line.avgOutputTokens) -
        computeBaseMonthlyCost(b, line.requestsPerMonth, line.avgInputTokens, line.avgOutputTokens)
      );
    },
  );

  const currentEffectiveCost = getEffectiveSelfServeCost(currentModel, line);
  const bestCandidate =
    qualifying.find(
      (m) =>
        computeBaseMonthlyCost(m, line.requestsPerMonth, line.avgInputTokens, line.avgOutputTokens) <=
        currentMonthlyCost + 0.01,
    ) ?? currentModel;

  const candidateBaseCost = computeBaseMonthlyCost(
    bestCandidate,
    line.requestsPerMonth,
    line.avgInputTokens,
    line.avgOutputTokens,
  );
  const shouldSwitch =
    bestCandidate.id !== currentModel.id &&
    candidateBaseCost <= currentMonthlyCost + 0.01 &&
    getEffectiveSelfServeCost(bestCandidate, line) < currentEffectiveCost - 0.01;

  const recommendedModel = shouldSwitch ? bestCandidate : currentModel;
  const recommendedBaseCost = shouldSwitch ? candidateBaseCost : currentMonthlyCost;

  const downgradeSavings = Math.max(0, currentMonthlyCost - recommendedBaseCost);
  const afterDowngrade = Math.max(0, currentMonthlyCost - downgradeSavings);

  const cachingEval = computeCachingSavings(
    recommendedModel,
    line.requestsPerMonth,
    line.avgInputTokens,
    line.repeatedPrefixShare,
  );
  const cachingSavings = Math.min(afterDowngrade, cachingEval.savings);
  const afterCaching = Math.max(0, afterDowngrade - cachingSavings);

  const batchEval = computeBatchSavings(recommendedModel, afterCaching, line.batchableShare);
  const batchSavings = Math.min(afterCaching, batchEval.savings);
  const afterBatch = Math.max(0, afterCaching - batchSavings);

  let routingSavings = 0;
  let routingSmallModel = null;
  let routingSplitPercent = 0;
  let routingRationale =
    'Already on the lowest-cost tier for this task, so no routing split is needed.';

  if (
    line.qualityRequirement !== 'cheapest_that_works' &&
    recommendedModel.taskTiers[line.taskType] >= 2 &&
    afterBatch > 0
  ) {
    const cheapestSmall = [...MODEL_CATALOG]
      .filter((m) => m.id !== recommendedModel.id)
      .sort((a, b) => getEffectiveSelfServeCost(a, line) - getEffectiveSelfServeCost(b, line))[0];

    if (cheapestSmall) {
      const smallCost = getEffectiveSelfServeCost(cheapestSmall, line);
      if (smallCost < afterBatch - 0.01) {
        routingSmallModel = cheapestSmall;
        routingSplitPercent = Math.round(taskMeta.routingEasyShare * 100);
        routingSavings = Math.max(0, (afterBatch - smallCost) * taskMeta.routingEasyShare);
        routingRationale = `${taskMeta.routingRationale} Sending ${routingSplitPercent}% to ${cheapestSmall.name} and keeping ${100 - routingSplitPercent}% on ${recommendedModel.name}.`;
      }
    }
  }

  const optimizedMonthlyCost = Math.max(0, afterBatch - routingSavings);
  const selfServeMonthlySavings = Math.max(0, currentMonthlyCost - optimizedMonthlyCost);
  const committedCapacitySavings = optimizedMonthlyCost * METERLINE_COMMITTED_DISCOUNT_RATE;
  const meterlineMonthlyCost = Math.max(0, optimizedMonthlyCost - committedCapacitySavings);

  // Pick 3 distinct models for the comparison table, preferring different providers first
  const topThree = [recommendedModel];
  const pushUnique = (model) => {
    if (!topThree.some((m) => m.id === model.id)) topThree.push(model);
  };
  for (const m of qualifying) {
    if (topThree.length >= 3) break;
    if (!topThree.some((existing) => existing.provider === m.provider)) pushUnique(m);
  }
  for (const m of qualifying) {
    if (topThree.length >= 3) break;
    pushUnique(m);
  }
  for (const m of MODEL_CATALOG) {
    if (topThree.length >= 3) break;
    pushUnique(m);
  }

  const topOptions = topThree.map((model) => {
    const estCost = getEffectiveSelfServeCost(model, line);
    const tier = model.taskTiers[line.taskType];
    return {
      modelId: model.id,
      modelName: model.name,
      provider: model.provider,
      providerName: model.providerName,
      capabilityTier: tier,
      capabilityLabel: CAPABILITY_TIER_LABELS[tier],
      estimatedMonthlyCost: estCost,
      monthlySavingsVsCurrent: currentMonthlyCost - estCost,
      isCurrent: model.id === currentModel.id,
      isRecommended: model.id === recommendedModel.id,
      tradeoff: model.tradeoffNote,
    };
  });

  const actions = [];
  if (downgradeSavings > 1) actions.push(`switching to ${recommendedModel.name}`);
  if (cachingSavings > 1) actions.push('turning on prompt caching');
  if (batchSavings > 1) actions.push('using the 24h Batch API');
  if (routingSavings > 1 && routingSmallModel) {
    actions.push(`routing ${routingSplitPercent}% of easy calls to ${routingSmallModel.name}`);
  }

  const pctSaved = Math.round((selfServeMonthlySavings / Math.max(0.01, currentMonthlyCost)) * 100);
  let summaryReason;
  if (actions.length === 0) {
    summaryReason = `${currentModel.name} is already cost-optimal for your ${taskMeta.shortLabel.toLowerCase()} quality bar and latency setup.`;
  } else if (shouldSwitch) {
    summaryReason = `${recommendedModel.name} meets your ${QUALITY_REQUIREMENT_META[line.qualityRequirement].label.toLowerCase()} bar for ${taskMeta.shortLabel.toLowerCase()}. Combining ${actions.join(', ')} cuts spend by ${pctSaved}%.`;
  } else {
    summaryReason = `Keep ${currentModel.name} for quality and save ${pctSaved}% by ${actions.join(' and ')}.`;
  }

  return {
    line,
    currentModel,
    recommendedModel,
    routingSmallModel,
    currentMonthlyCost,
    downgradeSavings,
    cachingSavings,
    batchSavings,
    routingSavings,
    optimizedMonthlyCost,
    selfServeMonthlySavings,
    committedCapacitySavings,
    meterlineMonthlyCost,
    routingSplitPercent,
    routingRationale,
    cachingNote: cachingEval.note,
    batchNote: batchEval.note,
    summaryReason,
    topOptions,
  };
}

export function calculateAuditReport(lines) {
  const lineResults = lines.map(optimizeWorkloadLine);

  const currentMonthlySpend = lineResults.reduce((s, r) => s + r.currentMonthlyCost, 0);
  const downgradeTotal = lineResults.reduce((s, r) => s + r.downgradeSavings, 0);
  const cachingTotal = lineResults.reduce((s, r) => s + r.cachingSavings, 0);
  const batchTotal = lineResults.reduce((s, r) => s + r.batchSavings, 0);
  const routingTotal = lineResults.reduce((s, r) => s + r.routingSavings, 0);
  const optimizedMonthlySpend = lineResults.reduce((s, r) => s + r.optimizedMonthlyCost, 0);
  const committedTotal = lineResults.reduce((s, r) => s + r.committedCapacitySavings, 0);
  const meterlineMonthlySpend = lineResults.reduce((s, r) => s + r.meterlineMonthlyCost, 0);

  const selfServeMonthlySavings = Math.max(0, currentMonthlySpend - optimizedMonthlySpend);
  const selfServeAnnualSavings = selfServeMonthlySavings * 12;
  const totalWithMeterlineMonthlySavings = Math.max(0, currentMonthlySpend - meterlineMonthlySpend);
  const totalWithMeterlineAnnualSavings = totalWithMeterlineMonthlySavings * 12;

  const savingsPercent =
    currentMonthlySpend > 0 ? (selfServeMonthlySavings / currentMonthlySpend) * 100 : 0;
  const totalWithMeterlinePercent =
    currentMonthlySpend > 0
      ? (totalWithMeterlineMonthlySavings / currentMonthlySpend) * 100
      : 0;

  let savingsTier = 'moderate';
  if (selfServeMonthlySavings < 50) {
    savingsTier = 'already_efficient';
  } else if (selfServeMonthlySavings > 1000 || totalWithMeterlineMonthlySavings > 1000) {
    savingsTier = 'high_savings';
  }

  const denom = Math.max(0.01, totalWithMeterlineMonthlySavings);

  const levers = [
    {
      key: 'downgrade',
      label: 'Model Right-Sizing',
      monthlySavings: downgradeTotal,
      annualSavings: downgradeTotal * 12,
      shareOfTotal: (downgradeTotal / denom) * 100,
      order: 1,
      explanation: 'Moves each line to the cheapest model that meets its task quality tier.',
    },
    {
      key: 'caching',
      label: 'Prompt Caching',
      monthlySavings: cachingTotal,
      annualSavings: cachingTotal * 12,
      shareOfTotal: (cachingTotal / denom) * 100,
      order: 2,
      explanation:
        'Runs on the recommended model (95% hit, 5% write rate) using real provider cache pricing.',
    },
    {
      key: 'batch',
      label: '24h Batch Pricing',
      monthlySavings: batchTotal,
      annualSavings: batchTotal * 12,
      shareOfTotal: (batchTotal / denom) * 100,
      order: 3,
      explanation: 'Applies to post-cache spend on the share of traffic that can wait 24 hours.',
    },
    {
      key: 'routing',
      label: 'Complexity Routing',
      monthlySavings: routingTotal,
      annualSavings: routingTotal * 12,
      shareOfTotal: (routingTotal / denom) * 100,
      order: 4,
      explanation: 'Routes the easy share of remaining traffic to the cheapest small model.',
    },
    {
      key: 'committed',
      label: 'Meterline Committed (-20%)',
      monthlySavings: committedTotal,
      annualSavings: committedTotal * 12,
      shareOfTotal: (committedTotal / denom) * 100,
      order: 5,
      explanation:
        'Flat 20% committed-use discount applied on top of your self-serve optimized spend.',
    },
  ];

  const waterfallMethodology = [
    '1. Model Right-Sizing first: switches to the cheapest model that meets your quality bar so later discounts are not calculated on a model you are dropping.',
    '2. Prompt Caching second: applies real cache read/write rates and minimum prefix sizes only to the target model.',
    '3. Batch Pricing third: discounts the 24h async share of post-cache spend (50% off where supported) without double-counting cached tokens.',
    '4. Complexity Routing fourth: splits remaining post-batch traffic using task-specific easy-query shares sent to a small model.',
    '5. Meterline Committed Capacity fifth: takes a flat 20% off the final remaining spend.',
  ];

  return {
    currentMonthlySpend,
    optimizedMonthlySpend,
    meterlineMonthlySpend,
    selfServeMonthlySavings,
    selfServeAnnualSavings,
    committedMonthlySavings: committedTotal,
    totalWithMeterlineMonthlySavings,
    totalWithMeterlineAnnualSavings,
    savingsPercent,
    totalWithMeterlinePercent,
    savingsTier,
    lines: lineResults,
    levers,
    waterfallMethodology,
  };
}

export function formatCurrency(amount) {
  if (!Number.isFinite(amount)) return '$0';
  if (amount >= 1000) {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 0,
    }).format(amount);
  }
  if (amount >= 10) {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(amount);
  }
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}
