// প্রোডাক্ট ডিটেইল পেজের স্কেলেটন — গ্যালারি, দাম/অ্যাকশন ও রিভিউ ব্লক
// আসল লেআউটের মতোই সাজানো, যাতে লোড শেষে কোনো লাফ (layout shift) না লাগে।
export default function ProductLoading() {
  return (
    <div
      className="mx-auto max-w-7xl animate-pulse px-4 py-2 md:py-8"
      role="status"
      aria-busy="true"
      aria-label="লোড হচ্ছে"
    >
      {/* Breadcrumb */}
      <div className="mb-0 flex gap-2 md:mb-6">
        <div className="h-3 w-10 rounded bg-muted" />
        <div className="h-3 w-3 rounded bg-muted" />
        <div className="h-3 w-20 rounded bg-muted" />
      </div>

      <div className="grid gap-2.5 md:gap-10 lg:grid-cols-2">
        {/* Gallery */}
        <div className="space-y-3">
          <div className="aspect-square w-full rounded-2xl bg-muted" />
          <div className="flex gap-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="size-14 rounded-lg bg-muted sm:size-16" />
            ))}
          </div>
        </div>

        {/* Info */}
        <div className="space-y-4">
          <div className="h-7 w-4/5 rounded bg-muted md:h-9" />
          <div className="flex items-end gap-3">
            <div className="h-8 w-32 rounded bg-muted md:h-10" />
            <div className="h-4 w-20 rounded bg-muted" />
          </div>
          <div className="h-4 w-24 rounded bg-muted" />

          {/* quantity + buttons */}
          <div className="h-8 w-32 rounded-full bg-muted" />
          <div className="flex gap-2">
            <div className="h-11 flex-1 rounded-full bg-muted" />
            <div className="h-11 flex-1 rounded-full bg-muted" />
          </div>
          <div className="flex gap-2">
            <div className="h-11 flex-1 rounded-full bg-muted" />
            <div className="h-11 flex-1 rounded-full bg-muted" />
          </div>

          <div className="h-px w-full bg-muted" />

          {/* description */}
          <div className="h-5 w-36 rounded bg-muted" />
          <div className="space-y-2">
            <div className="h-3 w-full rounded bg-muted" />
            <div className="h-3 w-11/12 rounded bg-muted" />
            <div className="h-3 w-2/3 rounded bg-muted" />
          </div>

          {/* seller card */}
          <div className="h-20 w-full rounded-xl bg-muted" />
        </div>
      </div>

      {/* Reviews */}
      <section className="mt-14">
        <div className="mb-6 h-6 w-40 rounded bg-muted" />
        <div className="grid gap-8 lg:grid-cols-[320px_1fr]">
          <div className="h-48 rounded-xl bg-muted" />
          <div className="space-y-4">
            <div className="h-24 w-full rounded-xl bg-muted" />
            <div className="h-24 w-full rounded-xl bg-muted" />
          </div>
        </div>
      </section>
    </div>
  );
}
