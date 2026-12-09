// অ্যাডমিন অর্ডার পেজের স্কেলেটন — শিরোনাম ও অর্ডার কার্ড + সাব-অর্ডার টেবিল।
export default function AdminOrdersLoading() {
  return (
    <div className="animate-pulse" role="status" aria-busy="true" aria-label="লোড হচ্ছে">
      <div className="mb-6 h-7 w-56 rounded bg-muted" />

      <div className="space-y-6">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="overflow-hidden rounded-xl border bg-card">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-muted/30 px-4 py-3">
              <div className="space-y-2">
                <div className="h-4 w-40 rounded bg-muted" />
                <div className="h-3 w-64 rounded bg-muted" />
              </div>
              <div className="flex items-center gap-3">
                <div className="h-5 w-16 rounded bg-muted" />
                <div className="h-5 w-20 rounded-full bg-muted" />
                <div className="h-5 w-20 rounded-full bg-muted" />
                <div className="h-5 w-20 rounded-full bg-muted" />
              </div>
            </div>
            <div className="h-10 border-b bg-muted/20" />
            {Array.from({ length: 2 }).map((_, j) => (
              <div key={j} className="flex items-center gap-4 border-b p-4 last:border-0">
                <div className="h-4 w-24 rounded bg-muted" />
                <div className="h-4 w-28 rounded bg-muted" />
                <div className="h-4 flex-1 rounded bg-muted" />
                <div className="h-4 w-16 rounded bg-muted" />
                <div className="h-8 w-32 rounded bg-muted" />
                <div className="h-8 w-24 rounded bg-muted" />
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
