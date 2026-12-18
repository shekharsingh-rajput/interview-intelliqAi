export default function Footer({ onOpenInfo }) {
  return (
    <footer className="relative z-10 border-t border-white/10 bg-dusk text-paper">
      <div className="mx-auto flex w-full max-w-[1680px] flex-col items-center justify-between gap-5 px-4 py-10 sm:flex-row sm:px-6 lg:px-10 xl:px-14">
        <p className="text-sm font-medium text-paper/90">
          &copy; 2026 IntelliqAI &middot; BangGang
        </p>

        <nav
          aria-label="Footer navigation"
          className="flex flex-wrap items-center justify-center gap-6 text-sm font-medium text-paper/80"
        >
          <a href="#features" className="transition-colors hover:text-white">
            Features
          </a>
          <a href="#domains" className="transition-colors hover:text-white">
            Domains
          </a>
          <button
            type="button"
            onClick={() => onOpenInfo('privacy')}
            className="transition-colors hover:text-white"
          >
            Privacy
          </button>
          <button
            type="button"
            onClick={() => onOpenInfo('terms')}
            className="transition-colors hover:text-white"
          >
            Terms
          </button>
          <button
            type="button"
            onClick={() => onOpenInfo('contact')}
            className="transition-colors hover:text-white"
          >
            Contact
          </button>
        </nav>
      </div>
    </footer>
  );
}
