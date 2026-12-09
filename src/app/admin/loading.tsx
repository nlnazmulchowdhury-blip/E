// অ্যাডমিন ড্যাশবোর্ডের স্কেলেটন — শিরোনাম ও ৬টি স্ট্যাট কার্ড।
export default function AdminLoading() {
  return (
    <div className="animate-pulse" role="status" aria-busy="true" aria-label="লোড হচ্ছে">
      <div className="mb-6 h-7 w-36 rounded bg-muted" />
      <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="min-w-0 rounded-xl bg-card p-3 ring-1 ring-foreground/10 sm:p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="h-3 w-24 rounded bg-muted" />
              <div className="size-4 rounded bg-muted" />
            </div>
            <div className="mt-2 h-7 w-16 rounded bg-muted" />
          </div>
        ))}
      </div>
    </div>
  );
}
