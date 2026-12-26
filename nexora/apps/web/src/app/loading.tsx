/**
 * Instant navigation feedback. Next streams this while the next route compiles
 * and fetches, so a slow API never looks like a blank white screen.
 */
export default function Loading() {
  return (
    <div className="mx-auto max-w-5xl space-y-5 px-1 py-6" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading…</span>
      <div className="h-7 w-1/3 animate-pulse rounded-lg bg-mist-200 dark:bg-ink-800" />
      <div className="h-4 w-2/3 animate-pulse rounded bg-mist-100 dark:bg-ink-800/70" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2, 3, 4, 5].map((index) => (
          <div key={index} className="h-36 animate-pulse rounded-2xl border border-mist-200 bg-mist-50 dark:border-ink-700 dark:bg-ink-900" />
        ))}
      </div>
    </div>
  );
}
