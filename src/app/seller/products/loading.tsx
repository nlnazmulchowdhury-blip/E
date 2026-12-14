// সেলার প্রোডাক্ট লিস্টের স্কেলেটন — শিরোনাম, সার্চ, ফিল্টার চিপ ও টেবিল।
import { getTranslations } from "next-intl/server";

export default async function SellerProductsLoading() {
  const t = await getTranslations("SellerCommon");
  return (
    <div className="animate-pulse" role="status" aria-busy="true" aria-label={t("loading")}>
      <div className="mb-6 flex items-center justify-between">
        <div className="h-7 w-40 rounded bg-muted" />
        <div className="h-9 w-36 rounded-md bg-muted" />
      </div>

      <div className="mb-4 flex items-center gap-2">
        <div className="h-9 w-64 rounded-md bg-muted" />
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-7 w-20 rounded-full bg-muted" />
        ))}
      </div>

      <div className="overflow-hidden rounded-xl border bg-card">
        <div className="h-10 border-b bg-muted/40" />
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 border-b p-4 last:border-0">
            <div className="size-10 shrink-0 rounded-md bg-muted" />
            <div className="h-4 flex-1 rounded bg-muted" />
            <div className="hidden h-4 w-24 rounded bg-muted sm:block" />
            <div className="h-4 w-16 rounded bg-muted" />
            <div className="h-5 w-20 rounded-full bg-muted" />
            <div className="h-8 w-24 rounded-md bg-muted" />
          </div>
        ))}
      </div>
    </div>
  );
}
