// উইশলিস্ট পেজের স্কেলেটন — শিরোনাম ও ৫-কলাম প্রোডাক্ট গ্রিডের আকৃতি।
export default function WishlistLoading() {
  return (
    <div
      className="mx-auto max-w-7xl animate-pulse px-4 py-10"
      role="status"
      aria-busy="true"
      aria-label="লোড হচ্ছে"
    >
      <div className="mb-8 h-7 w-44 rounded bg-muted" />
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        {Array.from({ length: 10 }).map((_, i) => (
          <div key={i} className="space-y-2 rounded-xl border p-3">
            <div className="aspect-square rounded-lg bg-muted" />
            <div className="h-3 w-3/4 rounded bg-muted" />
            <div className="h-3 w-1/2 rounded bg-muted" />
            <div className="h-9 w-full rounded-full bg-muted" />
          </div>
        ))}
      </div>
    </div>
  );
}
