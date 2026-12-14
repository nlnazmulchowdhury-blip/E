// সেলার শপ পেজের স্কেলেটন — কভার/প্রোফাইল কার্ড ও প্রোডাক্ট গ্রিড।
import { getTranslations } from "next-intl/server";

export default async function SellerShopLoading() {
  const t = await getTranslations("SellerCommon");
  return (
    <div className="animate-pulse space-y-8" role="status" aria-busy="true" aria-label={t("loading")}>
      <div className="overflow-hidden rounded-2xl border bg-card">
        <div className="aspect-[3/1] w-full bg-muted" />
        <div className="space-y-3 p-5">
          <div className="flex items-center gap-4">
            <div className="size-20 shrink-0 rounded-full bg-muted" />
            <div className="flex-1 space-y-2">
              <div className="h-6 w-44 rounded bg-muted" />
              <div className="h-3 w-24 rounded bg-muted" />
            </div>
          </div>
          <div className="h-3 w-2/3 rounded bg-muted" />
          <div className="flex flex-wrap gap-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-3 w-24 rounded bg-muted" />
            ))}
          </div>
        </div>
      </div>

      <section>
        <div className="mb-4 h-6 w-32 rounded bg-muted" />
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="space-y-2 rounded-xl border p-3">
              <div className="aspect-square rounded-lg bg-muted" />
              <div className="h-3 w-3/4 rounded bg-muted" />
              <div className="h-3 w-1/2 rounded bg-muted" />
              <div className="h-9 w-full rounded-full bg-muted" />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
