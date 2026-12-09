// অ্যাডমিন রিটার্ন পেজের স্কেলেটন — পেন্ডিং কার্ড ও রিকোয়েস্ট টেবিল।
export default function AdminReturnsLoading() {
  return (
    <div className="animate-pulse" role="status" aria-busy="true" aria-label="লোড হচ্ছে">
      <div className="mb-2 h-7 w-48 rounded bg-muted" />
      <div className="mb-6 h-3 w-80 rounded bg-muted" />

      <div className="mb-3 h-5 w-40 rounded bg-muted" />
      <div className="mb-8 space-y-3">
        {Array.from({ length: 2 }).map((_, i) => (
          <div key={i} className="rounded-xl border bg-card p-4">
            <div className="space-y-2">
              <div className="h-4 w-64 rounded bg-muted" />
              <div className="h-3 w-80 rounded bg-muted" />
              <div className="h-3 w-56 rounded bg-muted" />
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <div className="h-8 w-24 rounded-md bg-muted" />
              <div className="h-8 w-40 rounded-md bg-muted" />
              <div className="h-8 w-28 rounded-md bg-muted" />
            </div>
          </div>
        ))}
      </div>

      <div className="mb-3 h-5 w-32 rounded bg-muted" />
      <div className="overflow-hidden rounded-xl border bg-card">
        <div className="h-10 border-b bg-muted/40" />
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 border-b p-4 last:border-0">
            <div className="h-4 flex-1 rounded bg-muted" />
            <div className="hidden h-4 w-24 rounded bg-muted sm:block" />
            <div className="h-4 w-28 rounded bg-muted" />
            <div className="hidden h-4 w-20 rounded bg-muted lg:block" />
            <div className="h-5 w-24 rounded-full bg-muted" />
            <div className="h-4 w-20 rounded bg-muted" />
          </div>
        ))}
      </div>
    </div>
  );
}
