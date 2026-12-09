// অ্যাডমিন কমিশন পেজের স্কেলেটন — ডিফল্ট হার কার্ড ও সেলার টেবিল।
export default function AdminCommissionLoading() {
  return (
    <div className="animate-pulse" role="status" aria-busy="true" aria-label="লোড হচ্ছে">
      <div className="mb-2 h-7 w-64 rounded bg-muted" />
      <div className="mb-6 h-3 w-80 rounded bg-muted" />

      <div className="mb-8 rounded-xl border bg-card p-4">
        <div className="mb-3 h-5 w-40 rounded bg-muted" />
        <div className="mb-3 h-3 w-72 rounded bg-muted" />
        <div className="flex items-end gap-2">
          <div className="h-9 w-28 rounded-md bg-muted" />
          <div className="h-9 w-24 rounded-md bg-muted" />
        </div>
      </div>

      <div className="mb-3 h-5 w-48 rounded bg-muted" />
      <div className="overflow-hidden rounded-xl border bg-card">
        <div className="h-10 border-b bg-muted/40" />
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 border-b p-4 last:border-0">
            <div className="h-4 flex-1 rounded bg-muted" />
            <div className="h-4 w-16 rounded bg-muted" />
            <div className="h-4 w-20 rounded bg-muted" />
            <div className="h-9 w-40 rounded-md bg-muted" />
          </div>
        ))}
      </div>
    </div>
  );
}
