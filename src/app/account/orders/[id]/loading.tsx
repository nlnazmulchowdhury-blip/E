// অর্ডার ডিটেইলের স্কেলেটন — শিরোনাম, স্ট্যাটাস কার্ড, আইটেম ও পেমেন্ট সামারি।
export default function OrderDetailLoading() {
  return (
    <div
      className="mx-auto max-w-5xl animate-pulse px-4 py-10"
      role="status"
      aria-busy="true"
      aria-label="লোড হচ্ছে"
    >
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-2">
          <div className="h-7 w-48 rounded bg-muted" />
          <div className="h-3 w-40 rounded bg-muted" />
        </div>
        <div className="h-6 w-24 rounded-full bg-muted" />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <div className="rounded-xl border bg-card p-6">
            <div className="mb-4 h-5 w-32 rounded bg-muted" />
            <div className="h-14 w-full rounded bg-muted" />
          </div>
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className="rounded-xl border bg-card p-6">
              <div className="mb-4 flex items-center justify-between">
                <div className="h-5 w-40 rounded bg-muted" />
                <div className="h-5 w-20 rounded-full bg-muted" />
              </div>
              {Array.from({ length: 2 }).map((_, j) => (
                <div key={j} className="mb-3 flex items-center gap-4">
                  <div className="size-16 shrink-0 rounded-lg bg-muted" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3 w-2/3 rounded bg-muted" />
                    <div className="h-3 w-1/3 rounded bg-muted" />
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>

        <div className="space-y-6">
          <div className="rounded-xl border bg-card p-6">
            <div className="mb-3 h-5 w-32 rounded bg-muted" />
            <div className="space-y-2">
              <div className="h-3 w-40 rounded bg-muted" />
              <div className="h-3 w-32 rounded bg-muted" />
              <div className="h-3 w-full rounded bg-muted" />
            </div>
          </div>
          <div className="rounded-xl border bg-card p-6">
            <div className="mb-4 h-5 w-36 rounded bg-muted" />
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-3 w-full rounded bg-muted" />
              ))}
              <div className="h-5 w-2/3 rounded bg-muted" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
