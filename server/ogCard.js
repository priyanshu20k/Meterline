import { Resvg } from '@resvg/resvg-js';
import { formatCurrency } from '../src/lib/costEngine.js';

function escapeXml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function renderReportOgSvg(report) {
  if (!report) {
    return renderDefaultOgSvg();
  }

  const r = report.result;
  const isEfficient = r.savingsTier === 'already_efficient';
  const headlineAmount = isEfficient
    ? 'Already Efficient'
    : `${formatCurrency(r.selfServeAnnualSavings)}/yr`;
  const subCaption = isEfficient
    ? `Self-serve savings under $50/mo (${formatCurrency(r.currentMonthlySpend)}/mo spend)`
    : `Estimated annual LLM savings (${Math.round(r.savingsPercent)}% cut across ${report.workloadLines.length} workload${report.workloadLines.length === 1 ? '' : 's'})`;

  const currentMonthly = formatCurrency(r.currentMonthlySpend);
  const optimizedMonthly = formatCurrency(r.optimizedMonthlySpend);
  const meterlineAnnual = formatCurrency(r.totalWithMeterlineAnnualSavings);

  const topLever = [...r.levers]
    .filter((l) => l.key !== 'committed')
    .sort((a, b) => b.monthlySavings - a.monthlySavings)[0];

  const topLeverText =
    topLever && topLever.monthlySavings > 0
      ? `Top lever: ${topLever.label} (${formatCurrency(topLever.monthlySavings)}/mo)`
      : 'Deterministic cost audit across 6 providers';

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg width="1200" height="630" viewBox="0 0 1200 630" fill="none" xmlns="http://www.w3.org/2000/svg">
  <rect width="1200" height="630" fill="#0F172A"/>
  <rect x="36" y="36" width="1128" height="558" rx="16" fill="#111C33" stroke="#1E293B" stroke-width="2"/>

  <line x1="36" y1="128" x2="1164" y2="128" stroke="#1E293B" stroke-width="1"/>
  <line x1="36" y1="448" x2="1164" y2="448" stroke="#1E293B" stroke-width="1"/>
  <line x1="420" y1="448" x2="420" y2="594" stroke="#1E293B" stroke-width="1"/>
  <line x1="800" y1="448" x2="800" y2="594" stroke="#1E293B" stroke-width="1"/>

  <text x="80" y="92" fill="#F8FAFC" font-family="DejaVu Sans, Liberation Sans, sans-serif" font-size="28" font-weight="700">TokenAudit</text>
  <text x="255" y="92" fill="#94A3B8" font-family="DejaVu Sans, Liberation Sans, sans-serif" font-size="20" font-weight="400">by Meterline</text>
  <text x="1120" y="92" text-anchor="end" fill="#94A3B8" font-family="DejaVu Sans Mono, monospace" font-size="18">Public LLM Cost Audit</text>

  <text x="80" y="205" fill="#94A3B8" font-family="DejaVu Sans, Liberation Sans, sans-serif" font-size="22" font-weight="500">${escapeXml(isEfficient ? 'Audit Verdict' : 'Estimated Annual Self-Serve Savings')}</text>
  <text x="80" y="316" fill="#34D399" font-family="DejaVu Sans Mono, monospace" font-size="88" font-weight="700">${escapeXml(headlineAmount)}</text>
  <text x="80" y="370" fill="#E2E8F0" font-family="DejaVu Sans, Liberation Sans, sans-serif" font-size="23" font-weight="400">${escapeXml(subCaption)}</text>
  <text x="80" y="412" fill="#94A3B8" font-family="DejaVu Sans Mono, monospace" font-size="18">${escapeXml(topLeverText)}</text>

  <text x="80" y="498" fill="#94A3B8" font-family="DejaVu Sans, Liberation Sans, sans-serif" font-size="18">Current Monthly Spend</text>
  <text x="80" y="548" fill="#F8FAFC" font-family="DejaVu Sans Mono, monospace" font-size="36" font-weight="700">${escapeXml(currentMonthly)}/mo</text>

  <text x="460" y="498" fill="#94A3B8" font-family="DejaVu Sans, Liberation Sans, sans-serif" font-size="18">Optimized Monthly Spend</text>
  <text x="460" y="548" fill="#34D399" font-family="DejaVu Sans Mono, monospace" font-size="36" font-weight="700">${escapeXml(optimizedMonthly)}/mo</text>

  <text x="840" y="498" fill="#94A3B8" font-family="DejaVu Sans, Liberation Sans, sans-serif" font-size="18">With Meterline (-20%)</text>
  <text x="840" y="548" fill="#F8FAFC" font-family="DejaVu Sans Mono, monospace" font-size="36" font-weight="700">${escapeXml(meterlineAnnual)}/yr</text>
</svg>`;
}

export function renderDefaultOgSvg() {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg width="1200" height="630" viewBox="0 0 1200 630" fill="none" xmlns="http://www.w3.org/2000/svg">
  <rect width="1200" height="630" fill="#0F172A"/>
  <rect x="36" y="36" width="1128" height="558" rx="16" fill="#111C33" stroke="#1E293B" stroke-width="2"/>
  <line x1="36" y1="128" x2="1164" y2="128" stroke="#1E293B" stroke-width="1"/>
  <text x="80" y="92" fill="#F8FAFC" font-family="DejaVu Sans, Liberation Sans, sans-serif" font-size="28" font-weight="700">TokenAudit</text>
  <text x="255" y="92" fill="#94A3B8" font-family="DejaVu Sans, Liberation Sans, sans-serif" font-size="20">by Meterline</text>
  <text x="80" y="250" fill="#F8FAFC" font-family="DejaVu Sans, Liberation Sans, sans-serif" font-size="54" font-weight="700">Stop overpaying for frontier LLMs.</text>
  <text x="80" y="320" fill="#94A3B8" font-family="DejaVu Sans, Liberation Sans, sans-serif" font-size="26">Check model downgrades, prompt caching, batch pricing, and routing</text>
  <text x="80" y="362" fill="#94A3B8" font-family="DejaVu Sans, Liberation Sans, sans-serif" font-size="26">across OpenAI, Anthropic, Gemini, Mistral, DeepSeek, and Groq.</text>
  <text x="80" y="520" fill="#34D399" font-family="DejaVu Sans Mono, monospace" font-size="23" font-weight="600">Free · No login required · Deterministic pricing math</text>
</svg>`;
}

// Rasterize SVG to PNG so X/Twitter, Slack, and LinkedIn crawlers display the card
export function renderReportOgPng(report) {
  const resvg = new Resvg(renderReportOgSvg(report), {
    fitTo: { mode: 'width', value: 1200 },
    font: {
      loadSystemFonts: true,
      defaultFontFamily: 'DejaVu Sans',
    },
  });
  return resvg.render().asPng();
}
