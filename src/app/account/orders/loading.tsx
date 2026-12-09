// অর্ডার লিস্টের স্কেলেটন — শিরোনাম ও অর্ডার কার্ডের আকৃতি।
export default function OrdersLoading() {
  return (
    <div
      className="mx-auto max-w-5xl animate-pulse px-4 py-10"
      role="status"
      aria-busy="true"
      aria-label="লোড হচ্ছে"
    >
      <div className="mb-8 h-7 w-36 rounded bg-muted" />
      <div className="space-y-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="rounded-xl border bg-card p-5">
            <div className="flex items-center justify-between">
              <div className="space-y-2">
                <div className="h-4 w-32 rounded bg-muted" />
                <div className="h-3 w-24 rounded bg-muted" />
              </div>
              <div className="h-5 w-20 rounded-full bg-muted" />
            </div>
            <div className="mt-3 flex items-center gap-3">
              <div className="flex -space-x-3">
                {Array.from({ length: 4 }).map((_, j) => (
                  <div key={j} className="size-12 rounded-md border-2 border-background bg-muted" />
                ))}
              </div>
              <div className="flex-1 space-y-2">
                <div className="h-3 w-56 rounded bg-muted" />
                <div className="h-4 w-24 rounded bg-muted" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
