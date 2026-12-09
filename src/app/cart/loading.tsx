// কার্ট পেজের স্কেলেটন — বাম দিকে আইটেম কার্ড, ডানে অর্ডার সামারি কার্ড,
// আসল লেআউটের মতোই গ্রিড, যাতে লোড শেষে লেআউট লাফ না দেয়।
export default function CartLoading() {
  return (
    <div
      className="mx-auto max-w-7xl animate-pulse px-4 py-10"
      role="status"
      aria-busy="true"
      aria-label="লোড হচ্ছে"
    >
      <div className="mb-8 h-7 w-40 rounded bg-muted" />
      <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="flex gap-4 rounded-xl border bg-card p-4">
              <div className="size-24 shrink-0 rounded-lg bg-muted" />
              <div className="flex flex-1 flex-col justify-between gap-2">
                <div className="space-y-2">
                  <div className="h-4 w-3/4 rounded bg-muted" />
                  <div className="h-4 w-24 rounded bg-muted" />
                </div>
                <div className="flex items-center justify-between">
                  <div className="h-8 w-32 rounded bg-muted" />
                  <div className="h-4 w-16 rounded bg-muted" />
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="h-64 rounded-xl border bg-card p-6">
          <div className="h-5 w-28 rounded bg-muted" />
          <div className="mt-6 space-y-3">
            <div className="flex justify-between">
              <div className="h-4 w-20 rounded bg-muted" />
              <div className="h-4 w-16 rounded bg-muted" />
            </div>
            <div className="flex justify-between">
              <div className="h-4 w-24 rounded bg-muted" />
              <div className="h-4 w-28 rounded bg-muted" />
            </div>
            <div className="h-10 w-full rounded-full bg-muted" />
            <div className="h-10 w-full rounded-full bg-muted" />
          </div>
        </div>
      </div>
    </div>
  );
}
