// অ্যাডমিন সাইট সেটিংস পেজের স্কেলেটন — শিরোনাম ও ফর্ম কার্ড।
export default function AdminSettingsLoading() {
  return (
    <div
      className="mx-auto max-w-2xl animate-pulse"
      role="status"
      aria-busy="true"
      aria-label="লোড হচ্ছে"
    >
      <div className="mb-1 h-7 w-56 rounded bg-muted" />
      <div className="mb-6 h-3 w-80 rounded bg-muted" />

      <div className="space-y-5 rounded-xl border bg-card p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="space-y-2">
              <div className="h-3 w-24 rounded bg-muted" />
              <div className="h-9 w-full rounded-md bg-muted" />
            </div>
          ))}
        </div>

        <div className="space-y-2">
          <div className="h-3 w-40 rounded bg-muted" />
          <div className="h-9 w-full rounded-md bg-muted" />
        </div>

        <div className="rounded-xl border bg-card p-4">
          <div className="mb-3 h-4 w-32 rounded bg-muted" />
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="flex items-center gap-2">
                <div className="size-4 rounded bg-muted" />
                <div className="h-3 w-44 rounded bg-muted" />
              </div>
            ))}
          </div>
        </div>

        <div className="h-9 w-40 rounded-md bg-muted" />
      </div>
    </div>
  );
}
