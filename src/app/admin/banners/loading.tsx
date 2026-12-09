// অ্যাডমিন ব্যানার ম্যানেজমেন্ট পেজের স্কেলেটন — তালিকা, add button, এবং Prisma লোডিং।
export default function AdminBannersLoading() {
  return (
    <div className="mx-auto max-w-3xl animate-pulse" role="status" aria-busy="true" aria-label="লোড হচ্ছে">
      <div className="mb-4 h-8 w-48 rounded-md bg-muted" />

      <div className="mb-6 flex items-center justify-between">
        <div className="h-7 w-36 rounded bg-muted" />
        <div className="h-7 w-16 rounded bg-muted" />
      </div>

      <div className="mb-6 rounded-xl border bg-card p-5">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-2">
            <div className="h-3 w-20 rounded bg-muted" />
            <div className="h-10 w-full rounded-xl bg-muted" />
          </div>
          <div className="space-y-2">
            <div className="h-3 w-20 rounded bg-muted" />
            <div className="h-6 w-3/4 rounded bg-muted" />
            <div className="h-3 w-14 rounded bg-muted" />
            <div className="h-7 w-28 rounded bg-muted" />
          </div>
        </div>
      </div>

      <div className="mb-6 rounded-xl border bg-card p-5">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-2">
            <div className="h-3 w-24 rounded bg-muted" />
            <div className="h-6 w-full rounded bg-muted" />
          </div>
          <div className="space-y-2">
            <div className="h-3 w-16 rounded bg-muted" />
            <div className="h-6 w-full rounded bg-muted" />
          </div>
        </div>
      </div>

      <div className="mb-6 rounded-xl border bg-card p-5">
        <div className="grid gap-3">
          <div className="h-3 w-16 rounded bg-muted" />
          <div className="h-9 w-full rounded-md bg-muted" />
          <div className="h-3 w-16 rounded bg-muted" />
          <div className="h-9 w-full rounded-md bg-muted" />
        </div>
      </div>

      <div className="mb-6 rounded-xl border bg-card p-5">
        <div className="grid gap-3">
          <div className="h-3 w-20 rounded bg-muted" />
          <div className="h-3 w-14 rounded bg-muted" />
          <div className="h-3 w-24 rounded bg-muted" />
        </div>
      </div>

      <div className="flex items-center gap-3 pt-1">
        <div className="h-9 w-40 rounded-md bg-muted" />
        <div className="h-9 w-20 rounded-md bg-muted" />
      </div>
    </div>
  );
}
