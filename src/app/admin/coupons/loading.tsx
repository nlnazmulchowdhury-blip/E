// অ্যাডমিন কুপন পেজের স্কেলেটন — শিরোনাম, নতুন কুপন বাটন ও টেবিল রো।
export default function AdminCouponsLoading() {
  return (
    <div className="animate-pulse" role="status" aria-busy="true" aria-label="লোড হচ্ছে">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-2">
          <div className="h-7 w-56 rounded bg-muted" />
          <div className="h-3 w-72 rounded bg-muted" />
        </div>
        <div className="h-9 w-32 rounded-md bg-muted" />
      </div>

      <div className="overflow-hidden rounded-xl border bg-card">
        <div className="h-10 border-b bg-muted/40" />
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 border-b p-4 last:border-0">
            <div className="h-4 w-24 rounded bg-muted" />
            <div className="h-4 w-12 rounded bg-muted" />
            <div className="hidden h-4 w-20 rounded bg-muted sm:block" />
            <div className="h-4 w-14 rounded bg-muted" />
            <div className="hidden h-4 w-40 rounded bg-muted lg:block" />
            <div className="h-5 w-16 rounded-full bg-muted" />
            <div className="ml-auto h-8 w-40 rounded-md bg-muted" />
          </div>
        ))}
      </div>
    </div>
  );
}
