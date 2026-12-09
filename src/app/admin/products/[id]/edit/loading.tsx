// অ্যাডমিন প্রোডাক্ট এডিট পেজের স্কেলেটন — ফিরে যাওয়ার লিংক, শিরোনাম, ফর্ম ও প্রিভিউ।
export default function AdminEditProductLoading() {
  return (
    <div className="mx-auto max-w-2xl animate-pulse" role="status" aria-busy="true" aria-label="লোড হচ্ছে">
      <div className="mb-4 h-8 w-44 rounded-md bg-muted" />

      <div className="mb-6 flex items-center gap-3">
        <div className="h-7 w-40 rounded bg-muted" />
        <div className="h-5 w-24 rounded-full bg-muted" />
      </div>

      <div className="space-y-5 rounded-xl border bg-card p-5">
        <div className="space-y-2">
          <div className="h-3 w-24 rounded bg-muted" />
          <div className="h-9 w-full rounded-md bg-muted" />
        </div>

        <div className="space-y-2">
          <div className="h-3 w-20 rounded bg-muted" />
          <div className="h-9 w-full rounded-md bg-muted" />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-2">
            <div className="h-3 w-16 rounded bg-muted" />
            <div className="h-9 w-full rounded-md bg-muted" />
          </div>
          <div className="space-y-2">
            <div className="h-3 w-24 rounded bg-muted" />
            <div className="h-9 w-full rounded-md bg-muted" />
          </div>
          <div className="space-y-2">
            <div className="h-3 w-16 rounded bg-muted" />
            <div className="h-9 w-full rounded-md bg-muted" />
          </div>
        </div>

        <div className="space-y-2">
          <div className="h-3 w-20 rounded bg-muted" />
          <div className="h-24 w-full rounded-md bg-muted" />
        </div>

        <div className="flex items-center gap-2">
          <div className="size-4 rounded bg-muted" />
          <div className="h-3 w-28 rounded bg-muted" />
        </div>

        <div className="h-9 w-40 rounded-md bg-muted" />
      </div>

      <div className="mt-8 border-t pt-4">
        <div className="h-9 w-36 rounded-md bg-muted" />
      </div>
    </div>
  );
}
