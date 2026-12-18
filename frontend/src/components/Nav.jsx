import { useEffect, useRef, useState } from 'react';
import PlaneTakeoffButton from './PlaneTakeoffButton';

export default function Nav({ onOpenAuth }) {
  const [scrolled, setScrolled] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const menuBtnRef = useRef(null);
  const drawerRef = useRef(null);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 24);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!drawerOpen) return;

    const handleKey = (e) => {
      if (e.key === 'Escape') {
        setDrawerOpen(false);
        menuBtnRef.current?.focus();
      }
    };

    document.addEventListener('keydown', handleKey);
    document.body.style.overflow = 'hidden';

    requestAnimationFrame(() => {
      const firstLink = drawerRef.current?.querySelector('a, button');
      firstLink?.focus();
    });

    return () => {
      document.removeEventListener('keydown', handleKey);
      document.body.style.overflow = '';
    };
  }, [drawerOpen]);

  const handleNavClick = () => {
    setDrawerOpen(false);
  };

  return (
    <header
      className={`sticky top-0 z-40 glass-nav transition-all duration-300 ${
        scrolled ? 'py-2.5' : 'py-4'
      }`}
    >
      <nav
        aria-label="Primary navigation"
        className="mx-auto flex w-full max-w-[1680px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-10 xl:px-14"
      >
        <a
          href="#top"
          className="inline-flex items-center gap-2.5 rounded-lg text-xl font-semibold tracking-tight text-ink no-underline"
          aria-label="IntelliqAI Home"
        >
          <span
            className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-white/50 bg-clay text-sm font-bold text-white shadow-sm"
            aria-hidden="true"
          >
            iQ
          </span>
          <span className="font-display text-[1.35rem] font-semibold text-ink">
            intelliq<span className="text-clay">AI</span>
          </span>
        </a>

        {/* Desktop Links & CTAs */}
        <div className="hidden items-center gap-8 md:flex">
          <div className="flex items-center gap-6 text-[15px] font-medium text-ink-soft">
            <a
              href="#features"
              className="rounded-md px-1 py-0.5 transition-colors hover:text-ink"
            >
              Features
            </a>
            <a
              href="#domains"
              className="rounded-md px-1 py-0.5 transition-colors hover:text-ink"
            >
              Domains
            </a>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="rounded-full border border-ink/15 bg-white/30 px-4 py-2 text-sm font-semibold text-ink transition-colors hover:border-clay/50 hover:bg-white/50"
            >
              Log in
            </button>
            <PlaneTakeoffButton
              onClick={() => onOpenAuth('signup')}
              className="rounded-full bg-clay px-5 py-2 text-sm font-semibold text-white shadow-sm transition-transform hover:-translate-y-0.5 hover:bg-[#9E4930]"
            >
              Get Started
            </PlaneTakeoffButton>
          </div>
        </div>

        {/* Mobile Drawer Toggle */}
        <button
          ref={menuBtnRef}
          type="button"
          onClick={() => setDrawerOpen((v) => !v)}
          aria-expanded={drawerOpen}
          aria-controls="mobile-glass-drawer"
          aria-label={drawerOpen ? 'Close navigation menu' : 'Open navigation menu'}
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/45 bg-white/30 text-ink md:hidden"
        >
          {drawerOpen ? (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          ) : (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <line x1="3" y1="7" x2="21" y2="7" />
              <line x1="3" y1="12" x2="21" y2="12" />
              <line x1="3" y1="17" x2="21" y2="17" />
            </svg>
          )}
        </button>
      </nav>

      {/* Mobile Glass Drawer */}
      {drawerOpen && (
        <div
          id="mobile-glass-drawer"
          ref={drawerRef}
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
          className="fixed inset-x-4 top-20 z-50 glass-panel p-6 md:hidden"
        >
          <div className="flex flex-col gap-3">
            <a
              href="#features"
              onClick={handleNavClick}
              className="rounded-xl px-3 py-2.5 text-base font-semibold text-ink hover:bg-white/35"
            >
              Features
            </a>
            <a
              href="#domains"
              onClick={handleNavClick}
              className="rounded-xl px-3 py-2.5 text-base font-semibold text-ink hover:bg-white/35"
            >
              Domains
            </a>
            <hr className="my-1 border-ink/10" />
            <button
              type="button"
              onClick={() => {
                setDrawerOpen(false);
                onOpenAuth('login');
              }}
              className="w-full rounded-full border border-ink/20 bg-white/40 py-2.5 text-sm font-semibold text-ink"
            >
              Log in
            </button>
            <button
              type="button"
              onClick={() => {
                setDrawerOpen(false);
                onOpenAuth('signup');
              }}
              className="w-full rounded-full bg-clay py-2.5 text-sm font-semibold text-white"
            >
              Get Started
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
