// অ্যাডমিন স্টাফ পেজের স্কেলেটন — রিকোয়েস্ট, নতুন স্টাফ ফর্ম ও পারমিশন কার্ড।
export default function AdminStaffLoading() {
  return (
    <div className="animate-pulse space-y-8" role="status" aria-busy="true" aria-label="লোড হচ্ছে">
      <div className="h-7 w-56 rounded bg-muted" />

      <div className="space-y-4">
        <div className="h-5 w-48 rounded bg-muted" />
        {Array.from({ length: 2 }).map((_, i) => (
          <div key={i} className="space-y-2 rounded-xl border p-4">
            <div className="flex items-center gap-2">
              <div className="h-4 w-32 rounded bg-muted" />
              <div className="h-3 w-40 rounded bg-muted" />
              <div className="ml-auto h-5 w-16 rounded-full bg-muted" />
            </div>
            <div className="h-10 w-full rounded-lg bg-muted" />
          </div>
        ))}
      </div>

      <div className="space-y-4 rounded-xl border p-4">
        <div className="h-5 w-40 rounded bg-muted" />
        <div className="grid gap-4 sm:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="space-y-2">
              <div className="h-3 w-24 rounded bg-muted" />
              <div className="h-9 w-full rounded-md bg-muted" />
            </div>
          ))}
        </div>
        <div className="h-9 w-36 rounded-md bg-muted" />
      </div>

      <div className="space-y-4">
        <div className="h-5 w-40 rounded bg-muted" />
        {Array.from({ length: 2 }).map((_, i) => (
          <div key={i} className="space-y-3 rounded-xl border p-4">
            <div className="flex items-start justify-between">
              <div className="space-y-2">
                <div className="h-4 w-32 rounded bg-muted" />
                <div className="h-3 w-44 rounded bg-muted" />
              </div>
              <div className="h-8 w-20 rounded-md bg-muted" />
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {Array.from({ length: 8 }).map((_, j) => (
                <div key={j} className="h-4 w-full rounded bg-muted" />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
