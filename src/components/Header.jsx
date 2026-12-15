export function Header({ onNavigateHome, onJumpToCalculator, isSharedView }) {
  const handleSectionLink = (e, sectionId) => {
    if (!isSharedView) return;
    e.preventDefault();
    onNavigateHome();
    setTimeout(() => {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
    }, 50);
  };

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            onNavigateHome();
          }}
          className="font-display text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          TokenAudit
        </a>

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
        >
          <a
            href="#calculator"
            onClick={(e) => {
              if (isSharedView) {
                e.preventDefault();
                onJumpToCalculator();
              }
            }}
            className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
          >
            Calculator
          </a>
          <a
            href="#methodology"
            onClick={(e) => handleSectionLink(e, 'methodology')}
            className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
          >
            Methodology
          </a>
          <a
            href="#pricing-data"
            onClick={(e) => handleSectionLink(e, 'pricing-data')}
            className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
          >
            Pricing Data
          </a>
          <a
            href="#faq"
            onClick={(e) => handleSectionLink(e, 'faq')}
            className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
          >
            FAQ
          </a>
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onJumpToCalculator}
            className="px-4 py-2 text-sm font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            Audit Workload
          </button>
        </div>
      </div>
    </header>
  );
}
