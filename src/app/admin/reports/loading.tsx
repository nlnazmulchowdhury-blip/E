// অ্যাডমিন রিপোর্ট পেজের স্কেলেটন — স্ট্যাট কার্ড ও চারটি টেবিল সেকশন।
export default function AdminReportsLoading() {
  return (
    <div className="animate-pulse" role="status" aria-busy="true" aria-label="লোড হচ্ছে">
      <div className="mb-2 h-7 w-72 rounded bg-muted" />
      <div className="mb-6 h-3 w-80 rounded bg-muted" />

      <div className="mb-8 grid grid-cols-2 gap-3 md:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="rounded-xl border bg-card p-4">
            <div className="h-3 w-20 rounded bg-muted" />
            <div className="mt-2 h-5 w-16 rounded bg-muted" />
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <section key={i}>
            <div className="mb-3 h-5 w-40 rounded bg-muted" />
            <div className="overflow-hidden rounded-xl border bg-card">
              <div className="h-10 border-b bg-muted/40" />
              {Array.from({ length: 3 }).map((_, j) => (
                <div key={j} className="flex items-center gap-4 border-b p-4 last:border-0">
                  <div className="h-4 flex-1 rounded bg-muted" />
                  <div className="h-4 w-16 rounded bg-muted" />
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
