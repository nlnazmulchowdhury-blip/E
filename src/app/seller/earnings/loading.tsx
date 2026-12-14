// সেলার আয় পেজের স্কেলেটন — ৩ স্ট্যাট কার্ড, উইথড্র ফর্ম/হিস্ট্রি ও কমিশন তালিকা।
import { getTranslations } from "next-intl/server";

export default async function SellerEarningsLoading() {
  const t = await getTranslations("SellerCommon");
  return (
    <div className="animate-pulse" role="status" aria-busy="true" aria-label={t("loading")}>
      <div className="mb-6 h-7 w-48 rounded bg-muted" />

      <div className="mb-8 grid gap-4 sm:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="rounded-xl border bg-card p-4">
            <div className="h-3 w-28 rounded bg-muted" />
            <div className="mt-3 h-7 w-24 rounded bg-muted" />
          </div>
        ))}
      </div>

      <div className="mb-8 grid gap-8 lg:grid-cols-2">
        <div>
          <div className="mb-3 h-5 w-24 rounded bg-muted" />
          <div className="space-y-3 rounded-xl border bg-card p-5">
            <div className="h-9 w-full rounded-md bg-muted" />
            <div className="h-9 w-32 rounded-md bg-muted" />
            <div className="h-3 w-56 rounded bg-muted" />
          </div>
        </div>
        <div>
          <div className="mb-3 h-5 w-32 rounded bg-muted" />
          <div className="overflow-hidden rounded-xl border bg-card">
            {Array.from({ length: 3 }).map((_, i) => (
              <div
                key={i}
                className="flex items-center justify-between gap-3 border-b p-4 last:border-0"
              >
                <div className="space-y-2">
                  <div className="h-4 w-20 rounded bg-muted" />
                  <div className="h-3 w-32 rounded bg-muted" />
                </div>
                <div className="h-5 w-24 rounded-full bg-muted" />
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="mb-3 h-5 w-36 rounded bg-muted" />
      <div className="overflow-hidden rounded-xl border bg-card">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="flex items-center justify-between gap-3 border-b p-4 last:border-0"
          >
            <div className="space-y-2">
              <div className="h-4 w-40 rounded bg-muted" />
              <div className="h-3 w-28 rounded bg-muted" />
            </div>
            <div className="space-y-2 text-right">
              <div className="h-4 w-16 rounded bg-muted" />
              <div className="h-5 w-20 rounded-full bg-muted" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
