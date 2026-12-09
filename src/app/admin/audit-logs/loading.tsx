// অ্যাডমিন অডিট লগ পেজের স্কেলেটন — ফিল্টার বার ও লগ টেবিল।
export default function AdminAuditLogsLoading() {
  return (
    <div className="animate-pulse" role="status" aria-busy="true" aria-label="লোড হচ্ছে">
      <div className="mb-2 h-7 w-40 rounded bg-muted" />
      <div className="mb-6 h-3 w-80 rounded bg-muted" />

      <div className="mb-6 flex flex-wrap items-center gap-3 rounded-xl border bg-card p-3">
        <div className="h-8 w-32 rounded-md bg-muted" />
        <div className="h-8 w-32 rounded-md bg-muted" />
        <div className="h-8 w-48 rounded-md bg-muted" />
        <div className="h-8 w-20 rounded-md bg-muted" />
      </div>

      <div className="overflow-hidden rounded-xl border bg-card">
        <div className="h-10 border-b bg-muted/40" />
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 border-b p-4 last:border-0">
            <div className="h-4 w-28 rounded bg-muted" />
            <div className="h-4 w-32 rounded bg-muted" />
            <div className="h-5 w-20 rounded-full bg-muted" />
            <div className="h-5 w-24 rounded-full bg-muted" />
            <div className="hidden h-4 w-24 rounded bg-muted lg:block" />
            <div className="hidden h-4 flex-1 rounded bg-muted lg:block" />
          </div>
        ))}
      </div>
      <div className="mt-3 h-3 w-56 rounded bg-muted" />
    </div>
  );
}
