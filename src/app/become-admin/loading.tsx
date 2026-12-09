// অ্যাডমিন রিকোয়েস্ট পেজের স্কেলেটন — শিরোনাম ও কারণ ফর্ম।
export default function BecomeAdminLoading() {
  return (
    <div
      className="mx-auto max-w-lg animate-pulse px-4 py-12"
      role="status"
      aria-busy="true"
      aria-label="লোড হচ্ছে"
    >
      <div className="mb-8 flex flex-col items-center gap-2 text-center">
        <div className="size-12 rounded-full bg-muted" />
        <div className="h-6 w-48 rounded bg-muted" />
        <div className="h-3 w-72 rounded bg-muted" />
      </div>

      <div className="space-y-5 rounded-xl border bg-card p-6">
        <div className="space-y-2">
          <div className="h-3 w-44 rounded bg-muted" />
          <div className="h-24 w-full rounded-md bg-muted" />
        </div>
        <div className="h-10 w-40 rounded-md bg-muted" />
      </div>
    </div>
  );
}
