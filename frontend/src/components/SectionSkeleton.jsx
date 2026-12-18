export default function SectionSkeleton() {
  return (
    <div
      className="mx-auto my-8 w-full max-w-[1680px] px-4 sm:px-6 lg:px-10 xl:px-14"
      aria-busy="true"
      aria-label="Loading section"
    >
      <div className="glass-panel flex flex-col items-center justify-center gap-3 py-14 text-center">
        <div className="flex items-end gap-1.5" aria-hidden="true">
          <span className="h-5 w-1.5 animate-pulse rounded-full bg-clay" />
          <span className="h-7 w-1.5 animate-pulse rounded-full bg-ochre [animation-delay:150ms]" />
          <span className="h-4 w-1.5 animate-pulse rounded-full bg-moss [animation-delay:300ms]" />
        </div>
        <p className="font-display text-lg font-medium text-ink">
          Preparing your interview desk...
        </p>
        <span className="rounded-full border border-ink/10 bg-white/45 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-ink-soft">
          Master Every Technical Interview
        </span>
      </div>
    </div>
  );
}
