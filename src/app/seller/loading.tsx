// সেলার ড্যাশবোর্ডের স্কেলেটন — শিরোনাম, ৪টি স্ট্যাট কার্ড ও সাম্প্রতিক অর্ডার।
import { getTranslations } from "next-intl/server";

export default async function SellerLoading() {
  const t = await getTranslations("SellerCommon");
  return (
    <div className="animate-pulse" role="status" aria-busy="true" aria-label={t("loading")}>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="h-7 w-40 rounded bg-muted" />
        <div className="h-9 w-40 rounded-md bg-muted" />
      </div>

      <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="rounded-xl border bg-card p-4">
            <div className="h-3 w-28 rounded bg-muted" />
            <div className="mt-3 h-7 w-20 rounded bg-muted" />
          </div>
        ))}
      </div>

      <div className="mb-6 flex items-center justify-between">
        <div className="h-5 w-36 rounded bg-muted" />
        <div className="h-8 w-20 rounded-md bg-muted" />
      </div>

      <div className="space-y-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="flex flex-wrap items-center gap-4 rounded-xl border bg-card p-4">
            <div className="min-w-0 flex-1 space-y-2">
              <div className="h-4 w-32 rounded bg-muted" />
              <div className="h-3 w-48 rounded bg-muted" />
            </div>
            <div className="h-5 w-20 rounded-full bg-muted" />
            <div className="h-5 w-24 rounded bg-muted" />
          </div>
        ))}
      </div>
    </div>
  );
}
