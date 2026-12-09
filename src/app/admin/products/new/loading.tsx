// অ্যাডমিন নতুন প্রোডাক্ট পেজের স্কেলেটন — ফিরে যাওয়ার লিংক, শিরোনাম,
// লাইভ প্রিভিউ কার্ড ও ফর্মের ধাপগুলো (নাম/ক্যাটাগরি, দাম/স্টক, বিবরণ, ছবি, ফ্ল্যাশ সেল, স্ট্যাটাস)।
export default function AdminNewProductLoading() {
  return (
    <div className="mx-auto max-w-3xl animate-pulse" role="status" aria-busy="true" aria-label="লোড হচ্ছে">
      <div className="mb-4 h-8 w-48 rounded-md bg-muted" />

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="h-7 w-36 rounded bg-muted" />
        <div className="flex items-center gap-2">
          <div className="flex gap-1 rounded-lg border p-0.5">
            <div className="h-7 w-16 rounded bg-muted" />
            <div className="h-7 w-16 rounded bg-muted" />
            <div className="h-7 w-16 rounded bg-muted" />
          </div>
          <div className="size-9 rounded-lg border bg-muted" />
        </div>
      </div>

      <div className="mb-6 rounded-xl border bg-muted/30 p-3 sm:p-4">
        <div className="mx-auto space-y-4 rounded-xl border bg-card p-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <div className="aspect-square rounded-lg bg-muted" />
            </div>
            <div className="space-y-3">
              <div className="h-3 w-20 rounded bg-muted" />
              <div className="h-6 w-3/4 rounded bg-muted" />
              <div className="h-3 w-16 rounded bg-muted" />
              <div className="h-7 w-28 rounded bg-muted" />
              <div className="h-3 w-14 rounded bg-muted" />
              <div className="h-12 w-full rounded bg-muted" />
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <div className="h-3 w-24 rounded bg-muted" />
          <div className="h-10 w-full rounded-xl bg-muted" />
        </div>
        <div className="space-y-2">
          <div className="h-3 w-20 rounded bg-muted" />
          <div className="h-10 w-full rounded-xl bg-muted" />
        </div>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <div className="space-y-2">
          <div className="h-3 w-16 rounded bg-muted" />
          <div className="h-10 w-full rounded-xl bg-muted" />
        </div>
        <div className="space-y-2">
          <div className="h-3 w-24 rounded bg-muted" />
          <div className="h-10 w-full rounded-xl bg-muted" />
        </div>
        <div className="space-y-2">
          <div className="h-3 w-16 rounded bg-muted" />
          <div className="h-10 w-full rounded-xl bg-muted" />
        </div>
      </div>

      <div className="mt-4 space-y-2">
        <div className="h-3 w-20 rounded bg-muted" />
        <div className="h-24 w-full rounded-xl bg-muted" />
      </div>

      <div className="mt-4 space-y-2">
        <div className="h-3 w-20 rounded bg-muted" />
        <div className="h-10 w-full rounded-xl bg-muted" />
        <div className="h-10 w-full rounded-xl bg-muted" />
      </div>

      <div className="mt-4 rounded-xl border bg-card p-4">
        <div className="flex items-center gap-2">
          <div className="size-4 rounded bg-muted" />
          <div className="h-3 w-32 rounded bg-muted" />
        </div>
        <div className="mt-3 max-w-56 space-y-2">
          <div className="h-3 w-28 rounded bg-muted" />
          <div className="h-10 w-full rounded-xl bg-muted" />
        </div>
      </div>

      <div className="mt-4 space-y-2">
        <div className="h-3 w-16 rounded bg-muted" />
        <div className="h-9 w-full rounded-md bg-muted" />
      </div>

      <div className="mt-4 flex items-center gap-3 pt-1">
        <div className="h-9 w-40 rounded-md bg-muted" />
        <div className="h-9 w-20 rounded-md bg-muted" />
      </div>
    </div>
  );
}
