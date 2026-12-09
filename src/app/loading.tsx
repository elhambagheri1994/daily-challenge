/**
 * Instant Loading UI for every route: the root loading boundary wraps the
 * content area of all pages, so client-side navigation shows this skeleton
 * while the next route's dynamic payload streams in — instead of freezing
 * on the current page.
 */
export default function Loading() {
  return (
    <div className="animate-fade-up space-y-4" aria-busy="true" aria-label="Loading">
      <div className="h-8 w-2/3 rounded-lg bg-muted animate-pulse" />
      <div className="rounded-xl border bg-card p-6 space-y-4">
        <div className="h-5 w-1/3 rounded bg-muted animate-pulse" />
        <div className="h-4 w-full rounded bg-muted animate-pulse" />
        <div className="h-4 w-5/6 rounded bg-muted animate-pulse" />
        <div className="h-4 w-4/6 rounded bg-muted animate-pulse" />
      </div>
      <div className="rounded-xl border bg-card p-6 space-y-4">
        <div className="h-5 w-1/4 rounded bg-muted animate-pulse" />
        <div className="h-4 w-full rounded bg-muted animate-pulse" />
        <div className="h-4 w-3/6 rounded bg-muted animate-pulse" />
      </div>
    </div>
  );
}
