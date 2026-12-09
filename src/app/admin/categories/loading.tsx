// অ্যাডমিন ক্যাটাগরি পেজের স্কেলেটন — ফর্ম কার্ড ও ক্যাটাগরি তালিকা।
export default function AdminCategoriesLoading() {
  return (
    <div className="animate-pulse" role="status" aria-busy="true" aria-label="লোড হচ্ছে">
      <div className="mb-6 h-7 w-64 rounded bg-muted" />

      <div className="grid gap-8 lg:grid-cols-[380px_1fr]">
        <div className="h-fit rounded-xl border bg-card p-6">
          <div className="mb-4 h-5 w-32 rounded bg-muted" />
          <div className="space-y-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="space-y-2">
                <div className="h-3 w-24 rounded bg-muted" />
                <div className="h-9 w-full rounded-md bg-muted" />
              </div>
            ))}
            <div className="h-9 w-32 rounded-md bg-muted" />
          </div>
        </div>

        <div className="space-y-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="flex items-center justify-between rounded-xl border bg-card p-4">
              <div className="space-y-2">
                <div className="h-4 w-36 rounded bg-muted" />
                <div className="h-3 w-48 rounded bg-muted" />
              </div>
              <div className="h-8 w-16 rounded-md bg-muted" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
