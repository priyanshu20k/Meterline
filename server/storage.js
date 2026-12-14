import fs from 'fs';
import path from 'path';
import { nanoid } from 'nanoid';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');
const SAFE_ID_RE = /^[A-Za-z0-9_-]{6,32}$/;

let cache = null;

function readStore() {
  if (cache) return cache;
  try {
    if (fs.existsSync(STORE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(STORE_PATH, 'utf-8'));
      cache = {
        reports: parsed.reports && typeof parsed.reports === 'object' ? parsed.reports : {},
        leads: Array.isArray(parsed.leads) ? parsed.leads : [],
        dailyUsage:
          parsed.dailyUsage && typeof parsed.dailyUsage === 'object' ? parsed.dailyUsage : {},
      };
      return cache;
    }
  } catch (err) {
    console.error('[storage] Failed to read store.json, starting empty:', err);
  }
  cache = { reports: {}, leads: [], dailyUsage: {} };
  return cache;
}

function writeStore(store) {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpPath = `${STORE_PATH}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), 'utf-8');
    fs.renameSync(tmpPath, STORE_PATH);
  } catch (err) {
    console.error('[storage] Failed to write store.json:', err);
  }
}

export function getTodayUtcKey() {
  return new Date().toISOString().slice(0, 10);
}

// Public reports only keep workload fields and calculated results (no email or company info)
export function savePublicReport(workloadLines, result) {
  const store = readStore();
  const id = nanoid(10);

  const cleanLines = workloadLines.map((line) => ({
    id: line.id,
    label: line.label.slice(0, 80),
    provider: line.provider,
    modelId: line.modelId,
    requestsPerMonth: line.requestsPerMonth,
    avgInputTokens: line.avgInputTokens,
    avgOutputTokens: line.avgOutputTokens,
    taskType: line.taskType,
    qualityRequirement: line.qualityRequirement,
    repeatedPrefixShare: line.repeatedPrefixShare,
    batchableShare: line.batchableShare,
  }));

  const record = {
    id,
    createdAt: new Date().toISOString(),
    workloadLines: cleanLines,
    result,
  };

  store.reports[id] = record;
  writeStore(store);
  return record;
}

export function getPublicReport(id) {
  if (!SAFE_ID_RE.test(id)) return null;
  return readStore().reports[id] ?? null;
}

export function saveLeadRecord(payload, ipHash) {
  const store = readStore();
  const lead = {
    id: `lead_${nanoid(10)}`,
    email: payload.email,
    companyName: payload.companyName ?? '',
    role: payload.role ?? '',
    monthlySpendBand: payload.monthlySpendBand,
    captureType: payload.captureType,
    reportId: payload.reportId,
    createdAt: new Date().toISOString(),
    ipHash,
  };

  store.leads.push(lead);
  writeStore(store);
  return lead;
}

export function getDailyIntakeUsage() {
  const today = getTodayUtcKey();
  return readStore().dailyUsage[today] ?? { date: today, calls: 0, estimatedCostUsd: 0 };
}

export function recordDailyIntakeUsage(estimatedCostUsd) {
  const store = readStore();
  const today = getTodayUtcKey();
  const prev = store.dailyUsage[today] ?? { date: today, calls: 0, estimatedCostUsd: 0 };
  const next = {
    date: today,
    calls: prev.calls + 1,
    estimatedCostUsd: Number((prev.estimatedCostUsd + estimatedCostUsd).toFixed(6)),
  };
  store.dailyUsage[today] = next;
  writeStore(store);
  return next;
}
