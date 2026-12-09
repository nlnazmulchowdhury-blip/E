// অ্যাডমিন সেলার ডিটেইল পেজের স্কেলেটন — হেডার, ১২ স্ট্যাট কার্ড, তথ্য প্যানেল ও প্রোডাক্ট টেবিল।
export default function AdminSellerDetailLoading() {
  return (
    <div className="animate-pulse" role="status" aria-busy="true" aria-label="লোড হচ্ছে">
      <div className="mb-4 h-8 w-40 rounded-md bg-muted" />

      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <div className="h-7 w-52 rounded bg-muted" />
          <div className="h-4 w-32 rounded bg-muted" />
        </div>
        <div className="flex gap-2">
          <div className="h-8 w-24 rounded-md bg-muted" />
          <div className="h-8 w-24 rounded-md bg-muted" />
        </div>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {Array.from({ length: 12 }).map((_, i) => (
          <div key={i} className="rounded-xl border bg-card px-3 py-3">
            <div className="h-3 w-20 rounded bg-muted" />
            <div className="mt-2 h-5 w-14 rounded bg-muted" />
          </div>
        ))}
      </div>

      <div className="mb-6 grid gap-4 md:grid-cols-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="space-y-2 rounded-xl border bg-card p-4">
            <div className="h-3 w-24 rounded bg-muted" />
            <div className="h-3 w-full rounded bg-muted" />
            <div className="h-3 w-4/5 rounded bg-muted" />
            <div className="h-3 w-3/5 rounded bg-muted" />
          </div>
        ))}
      </div>

      <div className="overflow-hidden rounded-xl border bg-card">
        <div className="border-b bg-muted/40 px-4 py-2.5">
          <div className="h-4 w-40 rounded bg-muted" />
        </div>
        <div className="h-10 border-b bg-muted/20" />
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 border-b p-4 last:border-0">
            <div className="size-8 rounded border bg-muted" />
            <div className="h-4 flex-1 rounded bg-muted" />
            <div className="hidden h-4 w-20 rounded bg-muted sm:block" />
            <div className="h-4 w-16 rounded bg-muted" />
            <div className="hidden h-5 w-24 rounded-full bg-muted md:block" />
          </div>
        ))}
      </div>
    </div>
  );
}
