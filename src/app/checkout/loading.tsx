// চেকআউট পেজের স্কেলেটন — বাম দিকে ঠিকানা/পেমেন্ট/কুপন কার্ড, ডানে সামারি কার্ড।
export default function CheckoutLoading() {
  return (
    <div
      className="mx-auto max-w-7xl animate-pulse px-4 py-10"
      role="status"
      aria-busy="true"
      aria-label="লোড হচ্ছে"
    >
      <div className="mb-8 h-7 w-32 rounded bg-muted" />
      <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="space-y-4 rounded-xl border bg-card p-5">
              <div className="h-5 w-40 rounded bg-muted" />
              <div className="h-14 w-full rounded-lg bg-muted" />
              <div className="h-14 w-full rounded-lg bg-muted" />
            </div>
          ))}
        </div>
        <div className="h-80 rounded-xl border bg-card p-6">
          <div className="h-5 w-28 rounded bg-muted" />
          <div className="mt-6 space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3">
                <div className="size-12 rounded-md bg-muted" />
                <div className="h-4 flex-1 rounded bg-muted" />
                <div className="h-4 w-14 rounded bg-muted" />
              </div>
            ))}
            <div className="h-px w-full bg-muted" />
            <div className="flex justify-between">
              <div className="h-4 w-20 rounded bg-muted" />
              <div className="h-4 w-16 rounded bg-muted" />
            </div>
            <div className="h-4 w-full rounded bg-muted" />
          </div>
        </div>
      </div>
    </div>
  );
}
