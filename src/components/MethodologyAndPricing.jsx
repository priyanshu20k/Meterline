import { useState } from 'react';
import { Check, Code2, Copy, ExternalLink } from 'lucide-react';
import {
  MODEL_CATALOG,
  PRICING_VERIFIED_DATE,
  PROVIDER_META,
} from '../lib/pricingCatalog.js';

const PROVIDERS = [
  { id: 'all', label: 'All Providers (19)' },
  { id: 'openai', label: 'OpenAI' },
  { id: 'anthropic', label: 'Anthropic' },
  { id: 'google', label: 'Google Gemini' },
  { id: 'mistral', label: 'Mistral' },
  { id: 'deepseek', label: 'DeepSeek' },
  { id: 'groq', label: 'Groq Llama' },
];

const FAQS = [
  {
    q: 'Is my data stored?',
    a: 'Your workload inputs stay in your browser (localStorage) until you explicitly click "Create Shareable URL" or save a report with your email. If you use the optional plain-English AI intake, the prompt text is sent solely to our server-side parser and is not logged or sold. Saved public reports strip your email and company name completely.',
  },
  {
    q: 'How accurate is this?',
    a:
      'All token prices, prompt caching read/write rates, minimum cache thresholds, and 24-hour batch discounts come directly from each provider’s official pricing page (last verified ' +
      PRICING_VERIFIED_DATE +
      '). Levers run in a strict sequential waterfall so caching is never calculated on a replaced model and batch discounts never double-count cached tokens.',
  },
  {
    q: 'Why do you use AI only for the plain-English box?',
    a: 'LLMs are great at extracting intent from messy text like "40k chats a month with a long system prompt" and terrible at reliable financial arithmetic. Keeping pricing, tier matching, and waterfall savings 100% deterministic guarantees every number is reproducible and auditable.',
  },
  {
    q: 'How do you decide which cheaper model is "good enough"?',
    a: 'Every model is assigned a task-specific quality tier (Tier 3 Frontier, Tier 2 Strong Mid-Tier, Tier 1 Fast Economy) across six task types backed by public benchmarks (LMArena, SWE-bench Verified, LiveBench, IFEval) and provider documentation. We never downgrade a "must stay frontier" line below Tier 3.',
  },
  {
    q: 'How does Meterline’s 20% committed-capacity discount work?',
    a: 'Meterline pools committed-use API capacity across customers and runs a routing gateway. In this calculator we show a flat 20% discount layered strictly after self-serve optimizations so you can compare DIY savings against managed savings.',
  },
];

export function MethodologyAndPricing() {
  const [providerFilter, setProviderFilter] = useState('all');
  const [copiedEmbed, setCopiedEmbed] = useState(false);

  const visibleModels =
    providerFilter === 'all'
      ? MODEL_CATALOG
      : MODEL_CATALOG.filter((m) => m.provider === providerFilter);

  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://tokenaudit.dev';
  const embedSnippet = `<script src="${origin}/widget.js" async></script>`;

  const handleCopyEmbed = async () => {
    try {
      await navigator.clipboard.writeText(embedSnippet);
      setCopiedEmbed(true);
      setTimeout(() => setCopiedEmbed(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="border-t border-slate-200 bg-white">
      <section
        id="methodology"
        className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 border-b border-slate-200"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-5">
            <p className="text-xs font-medium text-emerald-800 mb-2">
              Deterministic Waterfall Math
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              No inflated savings. Every dollar is conserved.
            </h2>
            <p className="text-sm text-slate-600 mt-3 leading-relaxed">
              Most LLM calculators stack independent percentages together and promise 94% savings
              that never hold up in production. TokenAudit applies each lever only to the remaining
              spend after earlier levers. If your stack is already lean, it tells you that too.
            </p>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="border border-slate-200 rounded-lg p-5">
              <p className="text-xs font-medium text-slate-500 mb-1">
                Illustrative Benchmark · Mocked for Launch Preview
              </p>
              <p className="font-mono tabular-nums text-2xl font-bold text-slate-900">
                $4,820/mo → $1,190/mo
              </p>
              <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                Series A B2B SaaS running support chat on GPT-4o + nightly ticket tagging.
                Right-sizing batch tagging to Gemini 2.5 Flash-Lite and caching the 2,400-token
                support prompt cut spend 75%.
              </p>
            </div>
            <div className="border border-slate-200 rounded-lg p-5">
              <p className="text-xs font-medium text-slate-500 mb-1">
                Illustrative Benchmark · Mocked for Launch Preview
              </p>
              <p className="font-mono tabular-nums text-2xl font-bold text-slate-900">
                $11,400/mo → $3,890/mo
              </p>
              <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                DevTools team sending all PR reviews and boilerplate edits to Claude Opus 4.1.
                Routing 35% of simple edits plus enabling 90%-off Anthropic cache reads saved
                $90k/yr.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section
        id="pricing-data"
        className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 border-b border-slate-200"
      >
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-6">
          <div>
            <p className="text-xs font-medium text-slate-500 mb-1">
              Official Published Rates · Verified {PRICING_VERIFIED_DATE}
            </p>
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
              Pricing catalog across six providers
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
            {PROVIDERS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setProviderFilter(p.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  providerFilter === p.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-xl">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <th className="py-3 px-4 font-semibold">Provider & Model</th>
                <th className="py-3 px-4 font-semibold">Size Tier</th>
                <th className="py-3 px-4 font-semibold text-right">Input / 1M</th>
                <th className="py-3 px-4 font-semibold text-right">Output / 1M</th>
                <th className="py-3 px-4 font-semibold text-right">Cache Read / 1M</th>
                <th className="py-3 px-4 font-semibold text-right">Batch Discount</th>
                <th className="py-3 px-4 font-semibold text-right">Source</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleModels.map((model) => (
                <tr key={model.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                    {model.name}
                    <span className="block text-xs font-normal text-slate-500">
                      {model.providerName}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-slate-600 capitalize whitespace-nowrap">
                    {model.sizeTier}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                    ${model.inputPerMillion.toFixed(2)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                    ${model.outputPerMillion.toFixed(2)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                    {model.caching.supported
                      ? `$${model.caching.readPerMillion.toFixed(model.caching.readPerMillion < 0.1 ? 3 : 2)}`
                      : 'N/A'}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                    {model.batch.supported
                      ? `${Math.round(model.batch.discountRate * 100)}% off`
                      : 'N/A'}
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <a
                      href={model.pricingUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-emerald-800 hover:underline"
                    >
                      {PROVIDER_META[model.provider].name.split(' ')[0]} Docs
                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section id="faq" className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-4 space-y-6">
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
                Frequently asked questions
              </h2>
              <p className="text-sm text-slate-600 mt-2">
                Straight answers about data privacy, benchmark sources, and how the pricing math
                works.
              </p>
            </div>

            <div className="border border-slate-200 rounded-lg p-4 bg-slate-50/70">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 mb-1.5">
                <Code2 className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                Embed TokenAudit in your blog
              </div>
              <p className="text-xs text-slate-600 mb-3">
                Drop this script tag into any engineering post or newsletter archive:
              </p>
              <code className="block bg-white border border-slate-200 rounded px-2.5 py-2 font-mono text-[11px] text-slate-800 break-all mb-2.5">
                {embedSnippet}
              </code>
              <button
                type="button"
                onClick={handleCopyEmbed}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 hover:underline"
              >
                {copiedEmbed ? (
                  <>
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    Snippet copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    Copy script tag
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="lg:col-span-8 divide-y divide-slate-200">
            {FAQS.map((item) => (
              <div key={item.q} className="py-5 first:pt-0">
                <h3 className="font-display text-base font-semibold text-slate-900">{item.q}</h3>
                <p className="text-sm text-slate-600 mt-2 leading-relaxed">{item.a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-[#F8FAFC]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div>
            <span className="font-display font-semibold text-slate-900">TokenAudit</span>
            <span className="mx-2" aria-hidden="true">
              ·
            </span>
            <span>Built for Meterline (fictional company created for Round 1 assignment)</span>
          </div>
          <div className="flex items-center gap-5">
            <a href="#calculator" className="hover:text-slate-900">
              Calculator
            </a>
            <a href="#pricing-data" className="hover:text-slate-900">
              Pricing Sources
            </a>
            <a href="#faq" className="hover:text-slate-900">
              Privacy & FAQ
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
