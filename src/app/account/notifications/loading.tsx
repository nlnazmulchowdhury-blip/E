// নোটিফিকেশন পেজের স্কেলেটন — শিরোনাম, "সব পঠিত" বাটন ও নোটিফিকেশন কার্ড।
export default function NotificationsLoading() {
  return (
    <div
      className="mx-auto max-w-2xl animate-pulse px-4 py-8"
      role="status"
      aria-busy="true"
      aria-label="লোড হচ্ছে"
    >
      <div className="mb-6 flex items-center justify-between">
        <div className="space-y-2">
          <div className="h-7 w-40 rounded bg-muted" />
          <div className="h-3 w-52 rounded bg-muted" />
        </div>
        <div className="h-8 w-28 rounded-md bg-muted" />
      </div>

      <div className="space-y-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="flex items-start justify-between gap-3 rounded-xl border bg-card p-4">
            <div className="flex-1 space-y-2">
              <div className="h-4 w-1/2 rounded bg-muted" />
              <div className="h-3 w-full rounded bg-muted" />
              <div className="h-3 w-2/3 rounded bg-muted" />
              <div className="h-3 w-28 rounded bg-muted" />
            </div>
            <div className="h-8 w-14 shrink-0 rounded-md bg-muted" />
          </div>
        ))}
      </div>
    </div>
  );
}
