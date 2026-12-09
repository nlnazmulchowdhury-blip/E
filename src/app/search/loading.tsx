// সার্চ পেজের স্কেলেটন — ফিল্টার সাইডবার ও প্রোডাক্ট গ্রিডের আকৃতি ধরে রাখা হয়,
// যাতে ফিল্টার প্রয়োগের পর লোড হওয়ার সময় লেআউট লাফ না দেয়।
export default function SearchLoading() {
  return (
    <div
      className="mx-auto max-w-7xl animate-pulse px-4 py-10"
      role="status"
      aria-busy="true"
      aria-label="লোড হচ্ছে"
    >
      <div className="h-7 w-48 rounded bg-muted" />
      <div className="mb-8 mt-2 h-4 w-40 rounded bg-muted" />

      <div className="grid gap-8 lg:grid-cols-[240px_1fr]">
        {/* Filters */}
        <aside className="space-y-6">
          <div className="space-y-2">
            <div className="h-4 w-20 rounded bg-muted" />
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-4 w-4/5 rounded bg-muted" />
            ))}
          </div>
          <div className="space-y-2">
            <div className="h-4 w-16 rounded bg-muted" />
            <div className="flex gap-2">
              <div className="h-9 flex-1 rounded-md bg-muted" />
              <div className="h-9 flex-1 rounded-md bg-muted" />
            </div>
          </div>
          <div className="space-y-2">
            <div className="h-4 w-12 rounded bg-muted" />
            <div className="h-9 w-full rounded-md bg-muted" />
          </div>
          <div className="h-4 w-32 rounded bg-muted" />
          <div className="h-9 w-full rounded-md bg-muted" />
        </aside>

        {/* Results */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="space-y-2 rounded-xl border p-3">
              <div className="aspect-square rounded-lg bg-muted" />
              <div className="h-3 w-3/4 rounded bg-muted" />
              <div className="h-3 w-1/2 rounded bg-muted" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
