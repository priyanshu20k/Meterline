import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Link2,
  Loader2,
  Mail,
  Share2,
} from 'lucide-react';
import { formatCurrency } from '../lib/costEngine.js';
import { QUALITY_REQUIREMENT_META, TASK_TYPE_META } from '../lib/pricingCatalog.js';

const SPEND_BANDS = [
  { value: 'under_500', label: 'Under $500 / mo' },
  { value: '500_to_2k', label: '$500 – $2,000 / mo' },
  { value: '2k_to_10k', label: '$2,000 – $10,000 / mo' },
  { value: '10k_to_50k', label: '$10,000 – $50,000 / mo' },
  { value: 'over_50k', label: 'Over $50,000 / mo' },
];

function spendBandFor(monthlySpend) {
  if (monthlySpend < 500) return 'under_500';
  if (monthlySpend < 2000) return '500_to_2k';
  if (monthlySpend < 10000) return '2k_to_10k';
  if (monthlySpend < 50000) return '10k_to_50k';
  return 'over_50k';
}

export function ResultsView({
  lines,
  report,
  publicReportId,
  publicUrl,
  isSharedMode,
  onEnsurePublicReport,
  onCloneSharedWorkload,
}) {
  const [expandedLineIds, setExpandedLineIds] = useState(() =>
    Object.fromEntries(report.lines.map((l) => [l.line.id, true])),
  );

  const [isCreatingLink, setIsCreatingLink] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [showOgPreview, setShowOgPreview] = useState(false);
  const [shareError, setShareError] = useState(null);

  const [email, setEmail] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [role, setRole] = useState('');
  const [spendBand, setSpendBand] = useState(() => spendBandFor(report.currentMonthlySpend));
  const [isSubmittingLead, setIsSubmittingLead] = useState(false);
  const [leadError, setLeadError] = useState(null);
  const [leadSuccess, setLeadSuccess] = useState(null);

  const spendKey = `${report.currentMonthlySpend}:${report.optimizedMonthlySpend}`;
  const [prevSpendKey, setPrevSpendKey] = useState(spendKey);

  if (prevSpendKey !== spendKey) {
    setPrevSpendKey(spendKey);
    setSpendBand(spendBandFor(report.currentMonthlySpend));
    setLeadSuccess(null);
    setLeadError(null);
  }

  const toggleLine = (id) => {
    setExpandedLineIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleGenerateShareLink = async () => {
    setShareError(null);
    setIsCreatingLink(true);
    try {
      const saved = await onEnsurePublicReport();
      if (!saved) {
        setShareError('Could not generate a public link right now. Please try again.');
        return;
      }
      setShowOgPreview(true);
      try {
        await navigator.clipboard.writeText(saved.publicUrl);
        setCopiedUrl(true);
        setTimeout(() => setCopiedUrl(false), 2500);
      } catch {
        // Clipboard permission optional
      }
    } finally {
      setIsCreatingLink(false);
    }
  };

  const handleCopyExistingLink = async () => {
    if (!publicUrl) return;
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2500);
    } catch {
      // Clipboard fallback
    }
  };

  const captureType =
    report.savingsTier === 'already_efficient'
      ? 'price_alert'
      : report.savingsTier === 'high_savings'
        ? 'book_call'
        : 'save_report';

  const handleLeadSubmit = async (e) => {
    e.preventDefault();
    setLeadError(null);

    if (!email.trim() || !email.includes('@')) {
      setLeadError('Please enter a valid work email address.');
      return;
    }

    setIsSubmittingLead(true);
    try {
      const saved = await onEnsurePublicReport();
      if (!saved) {
        setLeadError('Could not save your report to the backend. Please try again.');
        return;
      }

      const res = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          companyName: companyName.trim(),
          role: role.trim(),
          monthlySpendBand: spendBand,
          captureType,
          reportId: saved.id,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setLeadError(data.error || 'Could not save your details. Please try again.');
        return;
      }

      setLeadSuccess({
        note: data.email?.note || 'Report saved successfully.',
        publicUrl: data.publicUrl,
        subject: data.email?.subject || 'Your TokenAudit Report',
        mode: data.email?.mode || 'preview',
      });
    } catch {
      setLeadError('Network error while saving your report. Please try again.');
    } finally {
      setIsSubmittingLead(false);
    }
  };

  const chartData = report.levers.map((lever) => ({
    name: lever.label,
    monthly: Number(lever.monthlySavings.toFixed(2)),
    annual: Number(lever.annualSavings.toFixed(2)),
    key: lever.key,
    order: lever.order,
  }));

  const isAlreadyEfficient = report.savingsTier === 'already_efficient';
  const isHighSavings = report.savingsTier === 'high_savings';

  const tweetShareText = isAlreadyEfficient
    ? `Audited our LLM API stack with TokenAudit by Meterline. Turns out our ${formatCurrency(report.currentMonthlySpend)}/mo setup is already well-optimized.`
    : `Audited our LLM API workloads with TokenAudit by Meterline: found ${formatCurrency(report.selfServeAnnualSavings)}/yr (${Math.round(report.savingsPercent)}%) in deterministic savings across right-sizing, caching, batching, and routing.`;

  const twitterIntentUrl = publicUrl
    ? `https://twitter.com/intent/tweet?text=${encodeURIComponent(tweetShareText)}&url=${encodeURIComponent(publicUrl)}`
    : null;

  return (
    <section
      id="results"
      aria-label="LLM Cost Optimization Results"
      className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-20"
    >
      {isSharedMode && (
        <div className="mb-8 rounded-xl border border-slate-200 bg-white px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="text-sm text-slate-700">
            <span className="font-semibold text-slate-900">Public Shared Audit</span>
            <span className="mx-2 text-slate-300" aria-hidden="true">
              ·
            </span>
            <span>Email and company name are stripped from public report URLs.</span>
          </div>
          {onCloneSharedWorkload && (
            <button
              type="button"
              onClick={onCloneSharedWorkload}
              className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-md hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0"
            >
              Audit Your Own Stack
            </button>
          )}
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-6">
        <div>
          <p className="text-xs font-medium text-slate-500 mb-1">
            Deterministic Cost Audit · {lines.length} workload{lines.length === 1 ? '' : 's'}
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            {isAlreadyEfficient
              ? 'Your current LLM stack is already lean.'
              : `Potential self-serve savings of ${formatCurrency(report.selfServeAnnualSavings)}/year`}
          </h2>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {publicUrl ? (
            <>
              <button
                type="button"
                onClick={handleCopyExistingLink}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-900 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap"
              >
                {copiedUrl ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                    Link Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    Copy Public Link
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => setShowOgPreview((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors whitespace-nowrap"
              >
                <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                {showOgPreview ? 'Hide Share Card' : 'Preview OG Card'}
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={handleGenerateShareLink}
              disabled={isCreatingLink}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-900 bg-white border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-60 transition-colors whitespace-nowrap"
            >
              {isCreatingLink ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  Creating link...
                </>
              ) : (
                <>
                  <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Create Shareable URL
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {shareError && (
        <div
          role="alert"
          className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900"
        >
          {shareError}
        </div>
      )}

      {publicUrl && publicReportId && showOgPreview && (
        <div className="mb-8 rounded-xl border border-slate-200 bg-white p-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-5 space-y-3">
              <h3 className="font-display text-base font-semibold text-slate-900">
                Shareable public report link
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                This URL includes server-rendered Open Graph and X/Twitter card metadata with your
                savings figure. Email and company name are never included.
              </p>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={publicUrl}
                  aria-label="Public report URL"
                  className="flex-1 h-9 rounded-md border border-slate-300 bg-slate-50 px-3 font-mono text-xs text-slate-800"
                />
                <button
                  type="button"
                  onClick={handleCopyExistingLink}
                  className="h-9 px-3 text-xs font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800 whitespace-nowrap"
                >
                  {copiedUrl ? 'Copied' : 'Copy'}
                </button>
              </div>
              <div className="flex items-center gap-4 pt-1 text-xs">
                <a
                  href={publicUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-emerald-800 hover:underline"
                >
                  Open public page
                  <ExternalLink className="w-3 h-3" aria-hidden="true" />
                </a>
                {twitterIntentUrl && (
                  <a
                    href={twitterIntentUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-slate-700 hover:text-slate-900 hover:underline"
                  >
                    Share on X / Twitter
                    <ExternalLink className="w-3 h-3" aria-hidden="true" />
                  </a>
                )}
              </div>
            </div>
            <div className="lg:col-span-7">
              <p className="text-xs text-slate-500 mb-2">
                Live dynamic Open Graph PNG preview (
                <span className="font-mono">/api/og/{publicReportId}.png</span>)
              </p>
              <div className="overflow-hidden rounded-lg border border-slate-200 bg-slate-950">
                <img
                  src={`/api/og/${publicReportId}.png`}
                  alt={`Open Graph share card showing ${formatCurrency(report.selfServeAnnualSavings)} annual savings`}
                  referrerPolicy="no-referrer"
                  className="w-full h-auto block"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 bg-white border border-slate-200 rounded-xl divide-y md:divide-y-0 md:divide-x divide-slate-200 mb-8">
        <div className="p-6 sm:p-7">
          <p className="text-xs font-medium text-slate-500 mb-2">Current Monthly Spend</p>
          <p className="font-mono tabular-nums text-3xl sm:text-4xl font-bold text-slate-900">
            {formatCurrency(report.currentMonthlySpend)}
            <span className="text-base font-normal text-slate-500">/mo</span>
          </p>
          <p className="text-xs text-slate-500 mt-2 font-mono tabular-nums">
            {formatCurrency(report.currentMonthlySpend * 12)}/yr at list pricing
          </p>
        </div>

        <div className="p-6 sm:p-7">
          <p className="text-xs font-medium text-slate-500 mb-2">Optimized Monthly Spend</p>
          <p className="font-mono tabular-nums text-3xl sm:text-4xl font-bold text-slate-900">
            {formatCurrency(report.optimizedMonthlySpend)}
            <span className="text-base font-normal text-slate-500">/mo</span>
          </p>
          <p className="text-xs text-slate-600 mt-2 font-mono tabular-nums">
            {Math.round(report.savingsPercent)}% self-serve reduction ·{' '}
            {formatCurrency(report.meterlineMonthlySpend)}/mo w/ Meterline (-20%)
          </p>
        </div>

        <div className="p-6 sm:p-7 bg-emerald-50/40">
          <p className="text-xs font-medium text-emerald-900 mb-2">Annual Savings Potential</p>
          <p className="font-mono tabular-nums text-3xl sm:text-4xl font-bold text-emerald-800">
            {formatCurrency(report.selfServeAnnualSavings)}
            <span className="text-base font-normal text-emerald-700">/yr</span>
          </p>
          <p className="text-xs text-emerald-900/80 mt-2 font-mono tabular-nums">
            Up to {formatCurrency(report.totalWithMeterlineAnnualSavings)}/yr with Meterline
            committed capacity
          </p>
        </div>
      </div>

      {isAlreadyEfficient && (
        <div className="mb-8 rounded-xl border border-slate-300 bg-white p-6">
          <h3 className="font-display text-lg font-semibold text-slate-900">
            Honest verdict: your setup is already well-optimized
          </h3>
          <p className="text-sm text-slate-600 mt-2 max-w-3xl leading-relaxed">
            Our deterministic audit found under{' '}
            <span className="font-mono font-semibold text-slate-900">$50/month</span> in additional
            savings ({formatCurrency(report.selfServeMonthlySavings)}/mo self-serve). Switching
            providers or re-architecting prompts right now would cost more engineering time than it
            saves. Leave your email below if you want us to alert you only when provider prices drop
            for your current models.
          </p>
        </div>
      )}

      {isHighSavings && (
        <div className="mb-8 rounded-xl border border-emerald-800 bg-slate-900 text-white p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-emerald-300 mb-2">
              High-Savings Workload · Over $1,000/month Identified
            </p>
            <h3 className="font-display text-2xl font-bold tracking-tight text-white">
              Capture an extra {formatCurrency(report.committedMonthlySavings)}/mo with Meterline
              committed capacity + routing gateway
            </h3>
            <p className="text-sm text-slate-300 mt-2 leading-relaxed">
              On top of your {formatCurrency(report.selfServeMonthlySavings)}/mo self-serve savings,
              Meterline&apos;s flat 20% committed-use discount brings your total savings to{' '}
              <span className="font-mono font-semibold text-emerald-300">
                {formatCurrency(report.totalWithMeterlineAnnualSavings)}/year
              </span>{' '}
              with automated complexity routing and zero provider lock-in.
            </p>
          </div>
          <a
            href="#lead-capture"
            className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-slate-950 bg-emerald-400 rounded-md hover:bg-emerald-300 transition-colors whitespace-nowrap shrink-0"
          >
            Book Meterline Architecture Call
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </a>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-10 items-stretch">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
          <div className="mb-4">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Monthly savings by optimization lever
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Applied sequentially so no token dollar is ever discounted twice.
            </p>
          </div>
          <div
            className="w-full h-64 mt-auto"
            role="img"
            aria-label="Horizontal bar chart comparing monthly dollar savings from model right-sizing, prompt caching, batch pricing, complexity routing, and Meterline committed capacity"
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                layout="vertical"
                margin={{ top: 4, right: 24, left: 12, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                <XAxis
                  type="number"
                  tickFormatter={(v) => `$${Number(v).toLocaleString()}`}
                  tick={{ fontSize: 12, fill: '#475569', fontFamily: 'JetBrains Mono' }}
                  axisLine={{ stroke: '#CBD5E1' }}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={168}
                  tick={{ fontSize: 12, fill: '#0F172A' }}
                  axisLine={{ stroke: '#CBD5E1' }}
                />
                <Tooltip
                  formatter={(value) => [
                    `${formatCurrency(Number(value))}/mo (${formatCurrency(Number(value) * 12)}/yr)`,
                    'Savings',
                  ]}
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #CBD5E1',
                    fontSize: '12px',
                    fontFamily: 'JetBrains Mono',
                  }}
                />
                <Bar dataKey="monthly" radius={[0, 4, 4, 0]} maxBarSize={28}>
                  {chartData.map((entry) => (
                    <Cell
                      key={entry.key}
                      fill={entry.key === 'committed' ? '#0F172A' : '#047857'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="font-display text-base font-semibold text-slate-900 mb-1">
            Why levers are applied in this order
          </h3>
          <p className="text-xs text-slate-500 mb-4">
            Levers interact. Caching a model you are replacing would inflate savings.
          </p>
          <ol className="space-y-3 text-xs text-slate-700 leading-relaxed">
            {report.waterfallMethodology.map((step) => (
              <li key={step} className="pb-3 border-b border-slate-100 last:border-b-0 last:pb-0">
                {step}
              </li>
            ))}
          </ol>
        </div>
      </div>

      <div className="space-y-6 mb-12">
        <div>
          <h3 className="font-display text-xl font-bold text-slate-900">
            Per-workload breakdown & model comparison
          </h3>
          <p className="text-sm text-slate-600 mt-1">
            Each workload shows exact current spend, recommended changes, non-overlapping lever
            attribution, and the top three qualifying models.
          </p>
        </div>

        {report.lines.map((item, idx) => {
          const isOpen = expandedLineIds[item.line.id] ?? true;
          const switched = item.recommendedModel.id !== item.currentModel.id;

          return (
            <article
              key={item.line.id}
              className="bg-white border border-slate-200 rounded-xl overflow-hidden"
            >
              <div className="p-6">
                <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                      <span className="font-mono font-semibold text-slate-500">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span>{TASK_TYPE_META[item.line.taskType].label}</span>
                      <span aria-hidden="true">·</span>
                      <span>{QUALITY_REQUIREMENT_META[item.line.qualityRequirement].label}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {item.line.requestsPerMonth.toLocaleString()} req/mo (
                        {item.line.avgInputTokens.toLocaleString()} in /{' '}
                        {item.line.avgOutputTokens.toLocaleString()} out)
                      </span>
                    </div>

                    <h4 className="font-display text-lg font-semibold text-slate-900">
                      {item.line.label}
                    </h4>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm pt-1">
                      <span className="text-slate-600">
                        {item.currentModel.name}{' '}
                        <span className="font-mono tabular-nums font-semibold text-slate-900">
                          ({formatCurrency(item.currentMonthlyCost)}/mo)
                        </span>
                      </span>
                      <ArrowRight className="w-4 h-4 text-slate-400" aria-hidden="true" />
                      <span className="text-slate-900 font-medium">
                        {switched ? item.recommendedModel.name : `Keep ${item.currentModel.name}`}
                        {item.routingSmallModel && item.routingSavings > 1
                          ? ` + ${item.routingSplitPercent}% ${item.routingSmallModel.name}`
                          : ''}{' '}
                        <span className="font-mono tabular-nums font-semibold text-emerald-800">
                          ({formatCurrency(item.optimizedMonthlyCost)}/mo)
                        </span>
                      </span>
                      <span aria-hidden="true" className="text-slate-300">
                        ·
                      </span>
                      <span className="font-mono tabular-nums font-semibold text-emerald-700">
                        Saves {formatCurrency(item.selfServeMonthlySavings)}/mo
                      </span>
                    </div>

                    <p className="text-sm text-slate-600 pt-1">{item.summaryReason}</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleLine(item.line.id)}
                    aria-expanded={isOpen}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 shrink-0 self-start"
                  >
                    {isOpen ? (
                      <>
                        Hide details
                        <ChevronUp className="w-4 h-4" aria-hidden="true" />
                      </>
                    ) : (
                      <>
                        Compare top 3 models
                        <ChevronDown className="w-4 h-4" aria-hidden="true" />
                      </>
                    )}
                  </button>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-5 gap-4 text-xs">
                  <div>
                    <span className="text-slate-500 block">1. Right-Sizing</span>
                    <span className="font-mono tabular-nums font-semibold text-slate-900">
                      -{formatCurrency(item.downgradeSavings)}/mo
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">2. Prompt Caching</span>
                    <span className="font-mono tabular-nums font-semibold text-slate-900">
                      -{formatCurrency(item.cachingSavings)}/mo
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">3. Batch Pricing</span>
                    <span className="font-mono tabular-nums font-semibold text-slate-900">
                      -{formatCurrency(item.batchSavings)}/mo
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">4. Routing Split</span>
                    <span className="font-mono tabular-nums font-semibold text-slate-900">
                      -{formatCurrency(item.routingSavings)}/mo
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">5. Meterline (-20%)</span>
                    <span className="font-mono tabular-nums font-semibold text-emerald-800">
                      -{formatCurrency(item.committedCapacitySavings)}/mo
                    </span>
                  </div>
                </div>
              </div>

              {isOpen && (
                <div className="border-t border-slate-200 bg-slate-50/60 p-6 space-y-5">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-slate-600">
                    <div>
                      <span className="font-semibold text-slate-800 block mb-0.5">
                        Caching math
                      </span>
                      {item.cachingNote}
                    </div>
                    <div>
                      <span className="font-semibold text-slate-800 block mb-0.5">Batch math</span>
                      {item.batchNote}
                    </div>
                    <div>
                      <span className="font-semibold text-slate-800 block mb-0.5">
                        Routing assumption
                      </span>
                      {item.routingRationale}
                    </div>
                  </div>

                  <div>
                    <h5 className="text-xs font-semibold text-slate-800 mb-2">
                      Top 3 qualifying model options for this line (including caching & batch)
                    </h5>
                    <div className="overflow-x-auto bg-white border border-slate-200 rounded-lg">
                      <table className="w-full text-left border-collapse text-xs sm:text-sm">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                            <th className="py-2.5 px-4 font-semibold">Model</th>
                            <th className="py-2.5 px-4 font-semibold">Quality Tier</th>
                            <th className="py-2.5 px-4 font-semibold text-right">
                              Est. Monthly Cost
                            </th>
                            <th className="py-2.5 px-4 font-semibold text-right">Monthly Delta</th>
                            <th className="py-2.5 px-4 font-semibold">Trade-off</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {item.topOptions.map((opt) => (
                            <tr
                              key={opt.modelId}
                              className={opt.isRecommended ? 'bg-emerald-50/40' : undefined}
                            >
                              <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                                {opt.modelName}
                                <span className="block text-xs font-normal text-slate-500">
                                  {opt.providerName}
                                  {opt.isRecommended ? ' · Recommended' : ''}
                                  {opt.isCurrent ? ' · Current' : ''}
                                </span>
                              </td>
                              <td className="py-3 px-4 text-slate-700 whitespace-nowrap">
                                {opt.capabilityLabel}
                              </td>
                              <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                                {formatCurrency(opt.estimatedMonthlyCost)}/mo
                              </td>
                              <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                                {opt.monthlySavingsVsCurrent >= 0.01 ? (
                                  <span className="text-emerald-700 font-semibold">
                                    Save {formatCurrency(opt.monthlySavingsVsCurrent)}
                                  </span>
                                ) : opt.monthlySavingsVsCurrent <= -0.01 ? (
                                  <span className="text-slate-500">
                                    +{formatCurrency(Math.abs(opt.monthlySavingsVsCurrent))}
                                  </span>
                                ) : (
                                  <span className="text-slate-500">Baseline</span>
                                )}
                              </td>
                              <td className="py-3 px-4 text-xs text-slate-600 min-w-[220px]">
                                {opt.tradeoff}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>

      <div id="lead-capture" className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5">
            <p className="text-xs font-medium text-emerald-800 mb-2">
              {isAlreadyEfficient
                ? 'Price-Drop Monitoring'
                : isHighSavings
                  ? 'Save Report + Meterline Call'
                  : 'Save & Email Report'}
            </p>
            <h3 className="font-display text-2xl font-bold text-slate-900">
              {isAlreadyEfficient
                ? 'Tell me when prices drop for my stack'
                : isHighSavings
                  ? 'Save your report & claim Meterline’s 20% committed discount'
                  : 'Email yourself a permanent link to this report'}
            </h3>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">
              {isAlreadyEfficient
                ? 'We’ll email you only if OpenAI, Anthropic, Google, Mistral, DeepSeek, or Groq cuts pricing on the models in your stack.'
                : isHighSavings
                  ? 'We’ll email your shareable report link right away and have a Meterline solutions engineer follow up about committed-use capacity and gateway routing.'
                  : 'Get a clean permalink you can share in Slack or your next sprint review. Your email and company name are never shown on the public link.'}
            </p>
          </div>

          <div className="lg:col-span-7">
            {leadSuccess ? (
              <div
                role="status"
                className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-5 space-y-3"
              >
                <div className="flex items-center gap-2 text-emerald-900 font-semibold text-sm">
                  <Check className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                  {captureType === 'price_alert'
                    ? 'Price-drop alert registered'
                    : captureType === 'book_call'
                      ? 'Report saved & Meterline call requested'
                      : 'Report saved to backend'}
                </div>
                <p className="text-sm text-emerald-950/90">{leadSuccess.note}</p>
                <div className="text-xs text-slate-700 bg-white border border-emerald-200 rounded-md p-3 space-y-1">
                  <div>
                    <span className="font-semibold">Email subject:</span> {leadSuccess.subject}
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <a
                      href={leadSuccess.publicUrl}
                      className="font-mono text-emerald-800 underline truncate"
                    >
                      {leadSuccess.publicUrl}
                    </a>
                    <button
                      type="button"
                      onClick={handleCopyExistingLink}
                      className="text-xs font-semibold text-slate-800 hover:text-emerald-800 shrink-0"
                    >
                      {copiedUrl ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <form onSubmit={handleLeadSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="lead-email"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      Work Email <span className="text-red-600">*</span>
                    </label>
                    <input
                      id="lead-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@company.com"
                      className="w-full h-10 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="lead-company"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      Company Name (optional)
                    </label>
                    <input
                      id="lead-company"
                      type="text"
                      maxLength={120}
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="Acme Labs"
                      className="w-full h-10 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="lead-role"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      Role (optional)
                    </label>
                    <input
                      id="lead-role"
                      type="text"
                      maxLength={80}
                      value={role}
                      onChange={(e) => setRole(e.target.value)}
                      placeholder="CTO, Staff Engineer, AI Lead"
                      className="w-full h-10 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="lead-spend-band"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      Monthly LLM Spend Band (optional)
                    </label>
                    <select
                      id="lead-spend-band"
                      value={spendBand}
                      onChange={(e) => setSpendBand(e.target.value)}
                      className="w-full h-10 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                    >
                      {SPEND_BANDS.map((b) => (
                        <option key={b.value} value={b.value}>
                          {b.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {leadError && (
                  <p role="alert" className="text-xs font-medium text-red-700">
                    {leadError}
                  </p>
                )}

                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-1">
                  <span className="text-xs text-slate-500">
                    Email & company name are stored privately and stripped from public URLs.
                  </span>
                  <button
                    type="submit"
                    disabled={isSubmittingLead}
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-emerald-700 rounded-md hover:bg-emerald-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
                  >
                    {isSubmittingLead ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                        Saving...
                      </>
                    ) : (
                      <>
                        <Mail className="w-4 h-4" aria-hidden="true" />
                        {isAlreadyEfficient
                          ? 'Alert Me on Price Drops'
                          : isHighSavings
                            ? 'Email Report & Request Call'
                            : 'Email My Report Link'}
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}