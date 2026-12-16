import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { Header } from './components/Header.jsx';
import { IntakeSection } from './components/IntakeSection.jsx';


const ResultsView = lazy(() =>
  import('./components/ResultsView.jsx').then((m) => ({ default: m.ResultsView }))
);
const MethodologyAndPricing = lazy(() =>
  import('./components/MethodologyAndPricing.jsx').then((m) => ({
    default: m.MethodologyAndPricing,
  }))
);

const STORAGE_KEY = 'tokenaudit_workload_lines_v1';

const DEFAULT_WORKLOAD_LINES = [
  {
    id: 'default_support_chat',
    label: 'Customer Support Bot',
    provider: 'openai',
    modelId: 'openai:gpt-4o',
    requestsPerMonth: 40_000,
    avgInputTokens: 2400,
    avgOutputTokens: 380,
    taskType: 'chat',
    qualityRequirement: 'good_enough',
    repeatedPrefixShare: 0.65,
    batchableShare: 0,
  },
  {
    id: 'default_ticket_tagging',
    label: 'Nightly Ticket Tagging Job',
    provider: 'openai',
    modelId: 'openai:gpt-4o',
    requestsPerMonth: 200_000,
    avgInputTokens: 550,
    avgOutputTokens: 60,
    taskType: 'classification_extraction',
    qualityRequirement: 'cheapest_that_works',
    repeatedPrefixShare: 0.3,
    batchableShare: 1.0,
  },
];

function loadSavedLines() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_WORKLOAD_LINES;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
  } catch {
    // ignore storage failures
  }
  return DEFAULT_WORKLOAD_LINES;
}

function getReportIdFromPath() {
  if (typeof window === 'undefined') return null;
  const match = window.location.pathname.match(/^\/r\/([A-Za-z0-9_-]{6,32})$/);
  return match ? match[1] : null;
}

export default function App() {
  const [sharedReportId, setSharedReportId] = useState(() => getReportIdFromPath());
  const [sharedReport, setSharedReport] = useState(null);
  const [sharedLoading, setSharedLoading] = useState(() => Boolean(getReportIdFromPath()));
  const [sharedError, setSharedError] = useState(null);

  const [lines, setLines] = useState(() => loadSavedLines());
  const [hasPendingReview, setHasPendingReview] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const [engineMod, setEngineMod] = useState(null);

  const [savedPublicId, setSavedPublicId] = useState(null);
  const [savedPublicUrl, setSavedPublicUrl] = useState(null);
  const [loadBelowFold, setLoadBelowFold] = useState(false);
  const belowFoldRef = useRef(null);

  const resultsRef = useRef(null);

  useEffect(() => {
    if (loadBelowFold) return;
    const onHashOrNav = () => {
      const hash = window.location.hash;
      if (['#methodology', '#pricing-data', '#faq'].includes(hash)) {
        setLoadBelowFold(true);
        setTimeout(() => {
          document.querySelector(hash)?.scrollIntoView({ behavior: 'smooth' });
        }, 120);
      }
    };
    onHashOrNav();
    window.addEventListener('hashchange', onHashOrNav);
    const el = belowFoldRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setLoadBelowFold(true);
      return () => window.removeEventListener('hashchange', onHashOrNav);
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setLoadBelowFold(true);
          observer.disconnect();
        }
      },
      { rootMargin: '250px' }
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      window.removeEventListener('hashchange', onHashOrNav);
    };
  }, [loadBelowFold]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
    } catch {
      // ignore quota errors
    }
  }, [lines]);

  useEffect(() => {
    const onPopState = () => {
      const nextId = getReportIdFromPath();
      setSharedReportId(nextId);
      if (!nextId) {
        setSharedReport(null);
        setSharedError(null);
        setSharedLoading(false);
      } else {
        setSharedLoading(true);
        setSharedError(null);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (!sharedReportId) return;
    let active = true;

    fetch(`/api/reports/${encodeURIComponent(sharedReportId)}`)
      .then(async (res) => {
        if (!res.ok) {
          throw new Error('This shared report could not be found or has expired.');
        }
        return await res.json();
      })
      .then((data) => {
        if (!active) return;
        setSharedReport(data);
        setSharedLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setSharedError(err instanceof Error ? err.message : 'Failed to load shared report.');
        setSharedLoading(false);
      });

    return () => {
      active = false;
    };
  }, [sharedReportId]);

  const calculatedReport = useMemo(() => {
    if (!showResults || !engineMod) return null;
    return engineMod.calculateAuditReport(lines);
  }, [lines, showResults, engineMod]);

  const handleChangeLines = (nextLines) => {
    setLines(nextLines);
    setSavedPublicId(null);
    setSavedPublicUrl(null);
  };

  const handleCalculate = async () => {
    setHasPendingReview(false);
    if (!engineMod) {
      const mod = await import('./lib/costEngine.js');
      setEngineMod(mod);
    }
    setShowResults(true);
    setTimeout(() => {
      resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const handleResetDefaults = () => {
    setLines(DEFAULT_WORKLOAD_LINES);
    setHasPendingReview(false);
    setSavedPublicId(null);
    setSavedPublicUrl(null);
  };

  const handleEnsurePublicReport = async () => {
    if (sharedReport) {
      return {
        id: sharedReport.id,
        publicUrl: `${window.location.origin}/r/${sharedReport.id}`,
      };
    }
    if (savedPublicId && savedPublicUrl) {
      return { id: savedPublicId, publicUrl: savedPublicUrl };
    }
    try {
      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lines }),
      });
      if (!res.ok) return null;
      const data = await res.json();
      setSavedPublicId(data.id);
      setSavedPublicUrl(data.publicUrl);
      return { id: data.id, publicUrl: data.publicUrl };
    } catch {
      return null;
    }
  };

  const navigateHome = () => {
    if (window.location.pathname !== '/') {
      window.history.pushState({}, '', '/');
    }
    setSharedReportId(null);
    setSharedReport(null);
    setSharedError(null);
    setSharedLoading(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const jumpToCalculator = () => {
    if (sharedReportId) {
      navigateHome();
      setTimeout(() => {
        document.getElementById('calculator')?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      document.getElementById('calculator')?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const cloneSharedWorkload = async () => {
    if (!sharedReport) return;
    if (!engineMod) {
      const mod = await import('./lib/costEngine.js');
      setEngineMod(mod);
    }
    setLines(sharedReport.workloadLines);
    setHasPendingReview(false);
    setShowResults(true);
    setSavedPublicId(null);
    setSavedPublicUrl(null);
    navigateHome();
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-slate-900">
      <Header
        onNavigateHome={navigateHome}
        onJumpToCalculator={jumpToCalculator}
        isSharedView={Boolean(sharedReportId)}
      />

      <main className="flex-1">
        {sharedReportId ? (
          <div className="pt-10">
            {sharedLoading ? (
              <div className="max-w-4xl mx-auto px-4 py-20 text-center">
                <p className="text-sm font-medium text-slate-600">
                  Loading public TokenAudit report...
                </p>
              </div>
            ) : sharedError || !sharedReport ? (
              <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
                <h1 className="font-display text-2xl font-bold text-slate-900">
                  Report not found
                </h1>
                <p className="text-sm text-slate-600">
                  {sharedError || 'This shared report link is invalid or no longer available.'}
                </p>
                <button
                  type="button"
                  onClick={navigateHome}
                  className="px-5 py-2.5 text-sm font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800"
                >
                  Run a New Cost Audit
                </button>
              </div>
            ) : (
              <Suspense
                fallback={
                  <div className="max-w-4xl mx-auto px-4 py-20 text-center">
                    <p className="text-sm font-medium text-slate-600">
                      Loading audit breakdown...
                    </p>
                  </div>
                }
              >
                <ResultsView
                  lines={sharedReport.workloadLines}
                  report={sharedReport.result}
                  publicReportId={sharedReport.id}
                  publicUrl={`${window.location.origin}/r/${sharedReport.id}`}
                  isSharedMode={true}
                  onEnsurePublicReport={handleEnsurePublicReport}
                  onCloneSharedWorkload={cloneSharedWorkload}
                />
              </Suspense>
            )}
          </div>
        ) : (
          <>
            <IntakeSection
              lines={lines}
              onChangeLines={handleChangeLines}
              onCalculate={handleCalculate}
              hasPendingReview={hasPendingReview}
              onSetPendingReview={setHasPendingReview}
              onResetDefaults={handleResetDefaults}
            />

            {showResults && calculatedReport && (
              <div ref={resultsRef}>
                <Suspense
                  fallback={
                    <div className="max-w-4xl mx-auto px-4 py-12 text-center">
                      <p className="text-sm font-medium text-slate-600">
                        Rendering cost breakdown...
                      </p>
                    </div>
                  }
                >
                  <ResultsView
                    lines={lines}
                    report={calculatedReport}
                    publicReportId={savedPublicId}
                    publicUrl={savedPublicUrl}
                    isSharedMode={false}
                    onEnsurePublicReport={handleEnsurePublicReport}
                  />
                </Suspense>
              </div>
            )}

            <div ref={belowFoldRef}>
              {loadBelowFold ? (
                <Suspense fallback={null}>
                  <MethodologyAndPricing />
                </Suspense>
              ) : null}
            </div>
          </>
        )}
      </main>
    </div>
  );
}




