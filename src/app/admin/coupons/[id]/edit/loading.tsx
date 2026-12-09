// কুপন এডিট পেজের স্কেলেটন — ফিরে যাওয়ার লিংক, শিরোনাম ও ফর্ম।
export default function EditCouponLoading() {
  return (
    <div className="max-w-2xl animate-pulse" role="status" aria-busy="true" aria-label="লোড হচ্ছে">
      <div className="mb-4 h-8 w-36 rounded-md bg-muted" />
      <div className="mb-6 flex items-center gap-3">
        <div className="h-7 w-32 rounded bg-muted" />
        <div className="h-7 w-28 rounded bg-muted" />
      </div>

      <div className="space-y-5 rounded-xl border bg-card p-5">
        <div className="space-y-2">
          <div className="h-3 w-24 rounded bg-muted" />
          <div className="h-9 w-full rounded-md bg-muted" />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <div className="h-3 w-20 rounded bg-muted" />
            <div className="h-9 w-full rounded-md bg-muted" />
          </div>
          <div className="space-y-2">
            <div className="h-3 w-24 rounded bg-muted" />
            <div className="h-9 w-full rounded-md bg-muted" />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <div className="h-3 w-28 rounded bg-muted" />
            <div className="h-9 w-full rounded-md bg-muted" />
          </div>
          <div className="space-y-2">
            <div className="h-3 w-20 rounded bg-muted" />
            <div className="h-9 w-full rounded-md bg-muted" />
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="size-4 rounded bg-muted" />
          <div className="h-3 w-24 rounded bg-muted" />
        </div>

        <div className="flex items-center gap-3">
          <div className="h-9 w-40 rounded-md bg-muted" />
          <div className="h-9 w-20 rounded-md bg-muted" />
        </div>
      </div>
    </div>
  );
}
