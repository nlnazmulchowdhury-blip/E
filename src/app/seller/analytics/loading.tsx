// সেলার অ্যানালিটিক্স পেজের স্কেলেটন — ফিল্টার, রেভিনিউ কার্ড, চার্ট ও টেবিল।
import { getTranslations } from "next-intl/server";

export default async function SellerAnalyticsLoading() {
  const t = await getTranslations("SellerCommon");
  return (
    <div className="animate-pulse space-y-6" role="status" aria-busy="true" aria-label={t("loading")}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="h-7 w-32 rounded bg-muted" />
        <div className="h-9 w-28 rounded-md bg-muted" />
      </div>

      <div className="flex flex-wrap gap-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-8 w-24 rounded-full bg-muted" />
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="space-y-2 rounded-xl border bg-card p-4">
            <div className="h-3 w-24 rounded bg-muted" />
            <div className="h-7 w-28 rounded bg-muted" />
            <div className="h-3 w-32 rounded bg-muted" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="space-y-2 rounded-xl border bg-card px-4 py-3">
            <div className="h-3 w-20 rounded bg-muted" />
            <div className="h-5 w-16 rounded bg-muted" />
          </div>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        {Array.from({ length: 2 }).map((_, i) => (
          <div key={i} className="rounded-xl border bg-card p-4">
            <div className="mb-3 h-5 w-36 rounded bg-muted" />
            <div className="h-52 w-full rounded-lg bg-muted" />
          </div>
        ))}
      </div>

      <div className="space-y-3">
        <div className="h-5 w-44 rounded bg-muted" />
        <div className="overflow-hidden rounded-xl border bg-card">
          <div className="h-10 border-b bg-muted/40" />
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="flex items-center gap-4 border-b p-4 last:border-0">
              <div className="size-9 rounded-lg bg-muted" />
              <div className="h-4 flex-1 rounded bg-muted" />
              <div className="h-4 w-16 rounded bg-muted" />
              <div className="hidden h-5 w-20 rounded-full bg-muted sm:block" />
              <div className="hidden h-4 w-14 rounded bg-muted md:block" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
