// সেলার আবেদন পেজের স্কেলেটন — শিরোনাম ও ফর্মের আকৃতি।
export default function BecomeSellerLoading() {
  return (
    <div
      className="mx-auto max-w-2xl animate-pulse px-4 py-12"
      role="status"
      aria-busy="true"
      aria-label="লোড হচ্ছে"
    >
      <div className="mb-8 flex items-center gap-3">
        <div className="size-12 rounded-xl bg-muted" />
        <div className="space-y-2">
          <div className="h-6 w-56 rounded bg-muted" />
          <div className="h-3 w-72 rounded bg-muted" />
        </div>
      </div>

      <div className="space-y-5 rounded-xl border bg-card p-6">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="space-y-2">
            <div className="h-3 w-28 rounded bg-muted" />
            <div className="h-9 w-full rounded-md bg-muted" />
          </div>
        ))}
        <div className="space-y-4 rounded-lg border bg-muted/40 p-4">
          <div className="h-4 w-40 rounded bg-muted" />
          <div className="h-3 w-64 rounded bg-muted" />
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className="space-y-2">
              <div className="h-3 w-24 rounded bg-muted" />
              <div className="h-9 w-full rounded-md bg-muted" />
            </div>
          ))}
        </div>
        <div className="h-10 w-40 rounded-md bg-muted" />
      </div>
    </div>
  );
}
