// শপ পেজের স্কেলেটন — ব্যানার, প্রোফাইল কার্ড, ব্যাজ ও প্রোডাক্ট গ্রিড।
export default function ShopLoading() {
  return (
    <div
      className="mx-auto max-w-7xl animate-pulse px-4 py-4 md:py-8"
      role="status"
      aria-busy="true"
      aria-label="লোড হচ্ছে"
    >
      <div className="aspect-[3/1] w-full rounded-2xl bg-muted" />

      <div className="-mt-6 rounded-2xl border bg-card p-5 shadow-sm sm:-mt-8 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <div className="size-20 shrink-0 rounded-full bg-muted" />
            <div className="flex-1 space-y-2">
              <div className="h-6 w-40 rounded bg-muted" />
              <div className="h-3 w-24 rounded bg-muted" />
              <div className="h-3 w-32 rounded bg-muted" />
            </div>
          </div>
          <div className="flex shrink-0 gap-2">
            <div className="h-9 w-20 rounded-xl bg-muted" />
            <div className="h-9 w-28 rounded-xl bg-muted" />
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-4 border-t pt-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-3 w-24 rounded bg-muted" />
          ))}
        </div>
      </div>

      <div className="mt-8">
        <div className="mb-4 flex items-center justify-between">
          <div className="h-6 w-28 rounded bg-muted" />
          <div className="h-9 w-40 rounded-md bg-muted" />
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          {Array.from({ length: 10 }).map((_, i) => (
            <div key={i} className="space-y-2 rounded-xl border p-3">
              <div className="aspect-square rounded-lg bg-muted" />
              <div className="h-3 w-3/4 rounded bg-muted" />
              <div className="h-3 w-1/2 rounded bg-muted" />
              <div className="h-9 w-full rounded-full bg-muted" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
