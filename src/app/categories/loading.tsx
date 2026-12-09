// ক্যাটাগরি তালিকা পেজের স্কেলেটন — হেডিং ও ক্যাটাগরি কার্ড গ্রিডের আকৃতি।
export default function CategoriesLoading() {
  return (
    <div
      className="mx-auto max-w-7xl animate-pulse px-4 py-10"
      role="status"
      aria-busy="true"
      aria-label="লোড হচ্ছে"
    >
      <div className="h-7 w-44 rounded bg-muted" />
      <div className="mb-8 mt-2 h-4 w-56 rounded bg-muted" />
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="space-y-3 rounded-xl border bg-card p-6">
            <div className="size-8 rounded bg-muted" />
            <div className="h-4 w-24 rounded bg-muted" />
            <div className="h-3 w-3/4 rounded bg-muted" />
            <div className="h-3 w-16 rounded bg-muted" />
          </div>
        ))}
      </div>
    </div>
  );
}
