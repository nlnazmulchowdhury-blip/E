// অ্যাডমিন প্রোডাক্ট পেজের স্কেলেটন — স্টক সামারি, সার্চ ও প্রোডাক্ট রো।
export default function AdminProductsLoading() {
  return (
    <div className="animate-pulse" role="status" aria-busy="true" aria-label="লোড হচ্ছে">
      <div className="mb-5 flex justify-end">
        <div className="h-8 w-32 rounded-md bg-muted" />
      </div>

      <div className="mb-5 grid grid-cols-3 divide-x divide-border rounded-xl border bg-card">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="min-w-0 px-3 py-3 sm:px-5 sm:py-4">
            <div className="h-3 w-20 rounded bg-muted" />
            <div className="mt-2 h-6 w-12 rounded bg-muted" />
          </div>
        ))}
      </div>

      <div className="mb-4 flex items-center gap-2">
        <div className="h-10 flex-1 rounded-lg bg-muted" />
        <div className="h-10 w-24 rounded-lg bg-muted" />
      </div>

      <div className="overflow-hidden rounded-xl border bg-card">
        <div className="h-8 border-b bg-muted/50" />
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="flex items-center gap-3 border-b px-3 py-2.5 last:border-b-0 sm:px-4">
            <div className="size-10 shrink-0 rounded-md bg-muted" />
            <div className="h-4 flex-1 rounded bg-muted" />
            <div className="hidden h-3 w-28 rounded bg-muted sm:block" />
            <div className="hidden h-4 w-20 rounded bg-muted sm:block" />
            <div className="hidden h-4 w-14 rounded bg-muted sm:block" />
            <div className="hidden h-3 w-24 rounded bg-muted sm:block" />
            <div className="size-8 rounded-md bg-muted" />
          </div>
        ))}
      </div>
    </div>
  );
}
