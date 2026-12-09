// অ্যাডমিন কাস্টমার লিস্টের স্কেলেটন — শিরোনাম ও টেবিল রো।
export default function AdminCustomersLoading() {
  return (
    <div className="animate-pulse" role="status" aria-busy="true" aria-label="লোড হচ্ছে">
      <div className="mb-6 space-y-2">
        <div className="h-7 w-64 rounded bg-muted" />
        <div className="h-3 w-96 max-w-full rounded bg-muted" />
      </div>

      <div className="overflow-hidden rounded-xl border bg-card">
        <div className="h-10 border-b bg-muted/40" />
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 border-b p-4 last:border-0">
            <div className="h-4 w-28 rounded bg-muted" />
            <div className="hidden h-4 w-44 rounded bg-muted sm:block" />
            <div className="hidden h-4 w-24 rounded bg-muted lg:block" />
            <div className="h-5 w-12 rounded-full bg-muted" />
            <div className="h-5 w-16 rounded-full bg-muted" />
            <div className="h-4 w-24 rounded bg-muted" />
            <div className="h-8 w-24 rounded-md bg-muted" />
          </div>
        ))}
      </div>
    </div>
  );
}
