import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Copy,
  FileSpreadsheet,
  Loader2,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {
  MODEL_BY_ID,
  PROVIDER_META,
  QUALITY_REQUIREMENT_META,
  TASK_TYPE_META,
  getModelsByProvider,
} from '../lib/pricingCatalog.js';
const MAX_PLAIN_ENGLISH_LENGTH = 1500;

const EXAMPLE_PROMPTS = [
  {
    label: 'Support Bot + Nightly Tagging',
    text: 'We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets.',
  },
  {
    label: 'Claude Opus Coding + RAG Docs',
    text: 'Our engineering team runs an internal code assistant on Claude Opus 4.1 (~18k requests/month, 3500 input tokens, 1200 output tokens, must stay frontier) plus a customer RAG Q&A bot on Claude Sonnet 4 doing 150k queries/month with a shared 2500-token policy prompt.',
  },
  {
    label: 'Already-Optimized Small Stack',
    text: 'We run a 30k/month ticket classifier on Gemini 2.5 Flash-Lite with short 300-token prompts and 40-token outputs, real-time only.',
  },
];

const SAMPLE_CSV = `model,n_requests,n_context_tokens_total,n_generated_tokens_total
gpt-4o,45000,99000000,18000000
claude-sonnet-4,22000,55000000,13200000
gpt-4.1-mini,180000,72000000,10800000`;

const PROVIDER_LIST = ['openai', 'anthropic', 'google', 'mistral', 'deepseek', 'groq'];

const TASK_LIST = [
  'chat',
  'classification_extraction',
  'summarisation',
  'code_generation',
  'rag_qa',
  'agentic_multistep',
];

const QUALITY_LIST = ['must_stay_frontier', 'good_enough', 'cheapest_that_works'];

export function IntakeSection({
  lines,
  onChangeLines,
  onCalculate,
  hasPendingReview,
  onSetPendingReview,
  onResetDefaults,
}) {
  const [aiEnabled, setAiEnabled] = useState(true);
  const [plainText, setPlainText] = useState(EXAMPLE_PROMPTS[0].text);
  const [isExtracting, setIsExtracting] = useState(false);
  const [intakeError, setIntakeError] = useState(null);
  const [csvFeedback, setCsvFeedback] = useState(null);
  const [editorReady, setEditorReady] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setEditorReady(true), 0);
    return () => clearTimeout(timer);
  }, []);
  const fileInputRef = useRef(null);
  const manualFormRef = useRef(null);

  const handleExtractPlainEnglish = async (e) => {
    e.preventDefault();
    setIntakeError(null);
    setCsvFeedback(null);

    const trimmed = plainText.trim();
    if (trimmed.length < 10) {
      setIntakeError(
        'Describe at least one model and approximate monthly volume (minimum 10 characters).',
      );
      return;
    }

    setIsExtracting(true);
    try {
      const res = await fetch('/api/intake', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description: trimmed }),
      });
      const data = await res.json();

      if (!res.ok) {
        setIntakeError(
          data.error ||
            'AI intake could not parse your workload. Please edit the manual form below.',
        );
        manualFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }

      if (!Array.isArray(data.lines) || data.lines.length === 0) {
        setIntakeError('No workload lines were returned. Please enter your workload manually below.');
        return;
      }

      onChangeLines(data.lines);
      onSetPendingReview(true);
      setTimeout(() => {
        manualFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    } catch {
      setIntakeError(
        'Network error reaching the AI intake endpoint. You can continue directly in the manual workload editor below.',
      );
      manualFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } finally {
      setIsExtracting(false);
    }
  };

  const handleCsvText = async (csvContent, sourceLabel) => {
    setIntakeError(null);
    const { parseUsageCsvToWorkloadLines } = await import('../lib/intakeSchema.js');
    const parsed = parseUsageCsvToWorkloadLines(csvContent);
    if (!parsed.ok) {
      setCsvFeedback(parsed.error);
      return;
    }
    onChangeLines(parsed.lines);
    onSetPendingReview(true);
    setCsvFeedback(
      `Imported ${parsed.lines.length} workload line${parsed.lines.length === 1 ? '' : 's'} from ${sourceLabel} (${parsed.rowsProcessed} rows). Review task types and caching shares below.`,
    );
    setTimeout(() => {
      manualFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 512 * 1024) {
      setCsvFeedback('CSV file is larger than 512 KB. Please export a single month summary.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      handleCsvText(String(reader.result || ''), file.name);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const updateLine = (id, patch, editedField) => {
    onChangeLines(
      lines.map((line) => {
        if (line.id !== id) return line;
        const nextInferred =
          editedField && line.inferredFields
            ? line.inferredFields.filter((f) => f !== editedField)
            : line.inferredFields;
        return {
          ...line,
          ...patch,
          inferredFields: nextInferred,
        };
      }),
    );
  };

  const handleProviderChange = (line, provider) => {
    const providerModels = getModelsByProvider(provider);
    const defaultModel = providerModels[0];
    updateLine(
      line.id,
      {
        provider,
        modelId: defaultModel ? defaultModel.id : line.modelId,
      },
      'modelId',
    );
  };

  const addLine = () => {
    const nextIndex = lines.length + 1;
    const newLine = {
      id: `line_${Date.now()}_${nextIndex}`,
      label: `Workload ${nextIndex}`,
      provider: 'anthropic',
      modelId: 'anthropic:claude-sonnet-4',
      requestsPerMonth: 50_000,
      avgInputTokens: 1500,
      avgOutputTokens: 400,
      taskType: 'rag_qa',
      qualityRequirement: 'good_enough',
      repeatedPrefixShare: 0.4,
      batchableShare: 0,
    };
    onChangeLines([...lines, newLine]);
  };

  const duplicateLine = (line) => {
    const clone = {
      ...line,
      id: `line_${Date.now()}_copy`,
      label: `${line.label} (Copy)`,
      inferredFields: [],
      inferenceNote: undefined,
    };
    onChangeLines([...lines, clone]);
  };

  const removeLine = (id) => {
    if (lines.length <= 1) return;
    onChangeLines(lines.filter((l) => l.id !== id));
  };

  const isInferred = (line, field) => Boolean(line.inferredFields?.includes(field));

  return (
    <section id="calculator" className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-16">
      <div className="max-w-3xl mb-10">
        <p className="text-sm font-medium text-emerald-800 mb-3">
          TokenAudit by Meterline Â· Free LLM API Cost Optimizer
        </p>
        <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 leading-[1.1] text-balance mb-4">
          Find out what your LLM bill should actually cost.
        </h1>
        <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl">
          Describe your AI workloads in plain English or enter token volumes manually. Get a
          deterministic breakdown across six providers with zero double-counting and no login.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 mb-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-slate-200">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              01. Describe your workload in plain English
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Optional AI parser turns rough descriptions into structured rows you review before any
              math runs. Cost calculation is 100% deterministic.
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <div className="inline-flex items-center p-1 bg-slate-100 rounded-md border border-slate-200">
              <button
                type="button"
                onClick={() => setAiEnabled(true)}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                  aiEnabled
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                AI Intake On
              </button>
              <button
                type="button"
                onClick={() => {
                  setAiEnabled(false);
                  setIntakeError(null);
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                  !aiEnabled
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Manual Only
              </button>
            </div>
          </div>
        </div>

        {aiEnabled ? (
          <form onSubmit={handleExtractPlainEnglish} className="mt-5">
            <label htmlFor="plain-english-input" className="sr-only">
              Describe your LLM workloads in plain English
            </label>
            <textarea
              id="plain-english-input"
              rows={3}
              maxLength={MAX_PLAIN_ENGLISH_LENGTH}
              value={plainText}
              onChange={(e) => setPlainText(e.target.value)}
              placeholder='Example: "We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets."'
              className="w-full rounded-lg border border-slate-300 bg-slate-50/50 px-4 py-3 text-sm sm:text-base text-slate-900 placeholder:text-slate-600 focus:bg-white focus:border-emerald-700 focus:outline-none transition-colors"
            />

            <div className="mt-3 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-600">
                <span className="font-medium text-slate-600">Load example:</span>
                {EXAMPLE_PROMPTS.map((ex) => (
                  <button
                    key={ex.label}
                    type="button"
                    onClick={() => {
                      setPlainText(ex.text);
                      setIntakeError(null);
                    }}
                    className="underline decoration-slate-300 underline-offset-4 hover:text-slate-900 hover:decoration-slate-900 transition-colors whitespace-nowrap"
                  >
                    {ex.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-4 shrink-0">
                <span className="font-mono tabular-nums text-xs text-slate-600">
                  {plainText.length} / {MAX_PLAIN_ENGLISH_LENGTH}
                </span>
                <button
                  type="submit"
                  disabled={isExtracting}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-emerald-700 rounded-md hover:bg-emerald-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
                >
                  {isExtracting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      Extracting fields...
                    </>
                  ) : (
                    <>
                      Extract Structured Lines
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>
        ) : (
          <div className="mt-5 text-sm text-slate-600">
            AI intake is turned off. Edit your workload lines directly in Step 02 below or import a
            console usage CSV.
          </div>
        )}

        <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
          <div className="flex flex-wrap items-center gap-3">
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleFileUpload}
              className="hidden"
              aria-label="Upload OpenAI or Anthropic usage CSV"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 font-medium text-slate-800 hover:text-emerald-800 transition-colors"
            >
              <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
              Import OpenAI / Anthropic Usage CSV
            </button>
            <span aria-hidden="true" className="text-slate-300">
              Â·
            </span>
            <button
              type="button"
              onClick={() => handleCsvText(SAMPLE_CSV, 'sample OpenAI/Anthropic export')}
              className="underline decoration-slate-300 underline-offset-4 hover:text-slate-900"
            >
              Load sample CSV export
            </button>
          </div>
          <span className="text-slate-600">
            Parsed locally in your browser Â· Form auto-saves across reloads
          </span>
        </div>

        {intakeError && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950 flex items-start gap-3"
          >
            <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <span className="font-semibold">Fallback to manual editor: </span>
              {intakeError}
            </div>
          </div>
        )}

        {csvFeedback && (
          <div
            role="status"
            className="mt-4 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-800"
          >
            {csvFeedback}
          </div>
        )}
      </div>

      {editorReady && (<div
        ref={manualFormRef}
        className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-slate-200">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              02. Review & configure workload lines
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              {hasPendingReview
                ? 'Fields marked "Inferred" were estimated by the parser. Confirm or edit any value below before running the cost engine.'
                : 'Add every distinct LLM job in your product. State persists automatically in your browser.'}
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onResetDefaults}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 border border-slate-200 rounded-md hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Reset Sample
            </button>
            <button
              type="button"
              onClick={addLine}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-900 border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Add Workload Line
            </button>
          </div>
        </div>

        {hasPendingReview && (
          <div
            role="status"
            className="mt-5 rounded-lg border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-sm text-emerald-950 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
          >
            <div>
              <span className="font-semibold">
                Extracted {lines.length} workload line{lines.length === 1 ? '' : 's'}.
              </span>{' '}
              Inspect any field labeled{' '}
              <span className="font-mono text-xs font-semibold text-amber-800">Inferred</span>{' '}
              before calculating.
            </div>
            <button
              type="button"
              onClick={onCalculate}
              className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-md hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0"
            >
              Confirm & Calculate
            </button>
          </div>
        )}

        <div className="divide-y divide-slate-200 mt-2">
          {lines.map((line, index) => {
            const providerModels = getModelsByProvider(line.provider);
            const activeModel = MODEL_BY_ID[line.modelId] ?? providerModels[0];

            return (
              <div key={line.id} className="py-6 first:pt-5">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                  <div className="flex items-center gap-3 flex-1 min-w-[220px]">
                    <span className="font-mono text-xs font-semibold text-slate-600">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <label htmlFor={`label-${line.id}`} className="sr-only">
                      Workload line name
                    </label>
                    <input
                      id={`label-${line.id}`}
                      type="text"
                      value={line.label}
                      maxLength={80}
                      onChange={(e) => updateLine(line.id, { label: e.target.value })}
                      className="font-display text-base font-semibold text-slate-900 bg-transparent border-b border-transparent hover:border-slate-300 focus:border-emerald-700 focus:outline-none py-0.5 w-full max-w-md"
                    />
                  </div>
                  <div className="flex items-center gap-3 text-xs text-slate-600">
                    {activeModel && (
                      <span className="font-mono tabular-nums hidden sm:inline">
                        ${activeModel.inputPerMillion.toFixed(2)} in / $
                        {activeModel.outputPerMillion.toFixed(2)} out per 1M
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => duplicateLine(line)}
                      title="Duplicate workload line"
                      className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900 px-2 py-1 rounded hover:bg-slate-100 transition-colors"
                    >
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      Duplicate
                    </button>
                    {lines.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeLine(line.id)}
                        title="Remove workload line"
                        className="inline-flex items-center gap-1 text-slate-600 hover:text-red-700 px-2 py-1 rounded hover:bg-red-50 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Remove
                      </button>
                    )}
                  </div>
                </div>

                {line.inferenceNote && (
                  <p className="text-xs text-slate-600 mb-4">
                    <span className="font-medium text-slate-700">Parser note:</span>{' '}
                    {line.inferenceNote}
                  </p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div>
                    <label
                      htmlFor={`provider-${line.id}`}
                      className="flex items-center justify-between text-xs font-medium text-slate-700 mb-1.5"
                    >
                      <span>Provider</span>
                      {isInferred(line, 'modelId') && (
                        <span className="font-mono text-[11px] font-medium text-amber-700">
                          Inferred
                        </span>
                      )}
                    </label>
                    <select
                      id={`provider-${line.id}`}
                      value={line.provider}
                      onChange={(e) => handleProviderChange(line, e.target.value)}
                      className="w-full h-10 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                    >
                      {PROVIDER_LIST.map((pid) => (
                        <option key={pid} value={pid}>
                          {PROVIDER_META[pid].name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor={`model-${line.id}`}
                      className="flex items-center justify-between text-xs font-medium text-slate-700 mb-1.5"
                    >
                      <span>Current Model</span>
                      {isInferred(line, 'modelId') && (
                        <span className="font-mono text-[11px] font-medium text-amber-700">
                          Inferred
                        </span>
                      )}
                    </label>
                    <select
                      id={`model-${line.id}`}
                      value={line.modelId}
                      onChange={(e) =>
                        updateLine(line.id, { modelId: e.target.value }, 'modelId')
                      }
                      className="w-full h-10 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                    >
                      {providerModels.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} ({m.sizeTier})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor={`task-${line.id}`}
                      className="flex items-center justify-between text-xs font-medium text-slate-700 mb-1.5"
                    >
                      <span>Task Type</span>
                      {isInferred(line, 'taskType') && (
                        <span className="font-mono text-[11px] font-medium text-amber-700">
                          Inferred
                        </span>
                      )}
                    </label>
                    <select
                      id={`task-${line.id}`}
                      value={line.taskType}
                      onChange={(e) =>
                        updateLine(line.id, { taskType: e.target.value }, 'taskType')
                      }
                      className="w-full h-10 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                    >
                      {TASK_LIST.map((t) => (
                        <option key={t} value={t}>
                          {TASK_TYPE_META[t].label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor={`quality-${line.id}`}
                      className="flex items-center justify-between text-xs font-medium text-slate-700 mb-1.5"
                    >
                      <span>Quality Requirement</span>
                      {isInferred(line, 'qualityRequirement') && (
                        <span className="font-mono text-[11px] font-medium text-amber-700">
                          Inferred
                        </span>
                      )}
                    </label>
                    <select
                      id={`quality-${line.id}`}
                      value={line.qualityRequirement}
                      onChange={(e) =>
                        updateLine(
                          line.id,
                          { qualityRequirement: e.target.value },
                          'qualityRequirement',
                        )
                      }
                      className="w-full h-10 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                    >
                      {QUALITY_LIST.map((q) => (
                        <option key={q} value={q}>
                          {QUALITY_REQUIREMENT_META[q].label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor={`req-${line.id}`}
                      className="flex items-center justify-between text-xs font-medium text-slate-700 mb-1.5"
                    >
                      <span>Requests / Month</span>
                      {isInferred(line, 'requestsPerMonth') && (
                        <span className="font-mono text-[11px] font-medium text-amber-700">
                          Inferred
                        </span>
                      )}
                    </label>
                    <input
                      id={`req-${line.id}`}
                      type="number"
                      min={1}
                      max={1_000_000_000}
                      step={1000}
                      value={line.requestsPerMonth}
                      onChange={(e) =>
                        updateLine(
                          line.id,
                          {
                            requestsPerMonth: Math.max(1, Number(e.target.value) || 0),
                          },
                          'requestsPerMonth',
                        )
                      }
                      className="w-full h-10 rounded-md border border-slate-300 bg-white px-3 font-mono tabular-nums text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor={`in-${line.id}`}
                      className="flex items-center justify-between text-xs font-medium text-slate-700 mb-1.5"
                    >
                      <span>Avg Input Tokens</span>
                      {isInferred(line, 'avgInputTokens') && (
                        <span className="font-mono text-[11px] font-medium text-amber-700">
                          Inferred
                        </span>
                      )}
                    </label>
                    <input
                      id={`in-${line.id}`}
                      type="number"
                      min={10}
                      max={500_000}
                      step={50}
                      value={line.avgInputTokens}
                      onChange={(e) =>
                        updateLine(
                          line.id,
                          {
                            avgInputTokens: Math.max(10, Number(e.target.value) || 0),
                          },
                          'avgInputTokens',
                        )
                      }
                      className="w-full h-10 rounded-md border border-slate-300 bg-white px-3 font-mono tabular-nums text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor={`out-${line.id}`}
                      className="flex items-center justify-between text-xs font-medium text-slate-700 mb-1.5"
                    >
                      <span>Avg Output Tokens</span>
                      {isInferred(line, 'avgOutputTokens') && (
                        <span className="font-mono text-[11px] font-medium text-amber-700">
                          Inferred
                        </span>
                      )}
                    </label>
                    <input
                      id={`out-${line.id}`}
                      type="number"
                      min={5}
                      max={100_000}
                      step={25}
                      value={line.avgOutputTokens}
                      onChange={(e) =>
                        updateLine(
                          line.id,
                          {
                            avgOutputTokens: Math.max(5, Number(e.target.value) || 0),
                          },
                          'avgOutputTokens',
                        )
                      }
                      className="w-full h-10 rounded-md border border-slate-300 bg-white px-3 font-mono tabular-nums text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
                    />
                  </div>

                  <div className="space-y-2.5">
                    <div>
                      <div className="flex items-center justify-between text-xs font-medium text-slate-700 mb-1">
                        <label htmlFor={`prefix-${line.id}`}>Repeated Prefix</label>
                        <span className="font-mono tabular-nums text-slate-900">
                          {Math.round(line.repeatedPrefixShare * 100)}%
                          {isInferred(line, 'repeatedPrefixShare') && (
                            <span className="ml-1.5 text-[11px] text-amber-700">Inferred</span>
                          )}
                        </span>
                      </div>
                      <input
                        id={`prefix-${line.id}`}
                        type="range"
                        min={0}
                        max={95}
                        step={5}
                        value={Math.round(line.repeatedPrefixShare * 100)}
                        onChange={(e) =>
                          updateLine(
                            line.id,
                            { repeatedPrefixShare: Number(e.target.value) / 100 },
                            'repeatedPrefixShare',
                          )
                        }
                        className="w-full accent-emerald-700"
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between text-xs font-medium text-slate-700 mb-1">
                        <label htmlFor={`batch-${line.id}`}>Can Wait 24h (Batch)</label>
                        <span className="font-mono tabular-nums text-slate-900">
                          {Math.round(line.batchableShare * 100)}%
                          {isInferred(line, 'batchableShare') && (
                            <span className="ml-1.5 text-[11px] text-amber-700">Inferred</span>
                          )}
                        </span>
                      </div>
                      <input
                        id={`batch-${line.id}`}
                        type="range"
                        min={0}
                        max={100}
                        step={5}
                        value={Math.round(line.batchableShare * 100)}
                        onChange={(e) =>
                          updateLine(
                            line.id,
                            { batchableShare: Number(e.target.value) / 100 },
                            'batchableShare',
                          )
                        }
                        className="w-full accent-emerald-700"
                      />
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="pt-6 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="text-xs text-slate-600">
            {lines.length} workload line{lines.length === 1 ? '' : 's'} configured Â· Deterministic
            cost engine across 19 models from 6 providers
          </div>
          <button
            type="button"
            onClick={onCalculate}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            Calculate Cost Breakdown
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    )}
    </section>
  );
}



