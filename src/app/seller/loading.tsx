// সেলার ড্যাশবোর্ডের স্কেলেটন — শিরোনাম, স্ট্যাট সারফেস ও চার্ট; কোনো অ্যানিমেশন নেই
import { getTranslations } from "next-intl/server";

export default async function SellerLoading() {
  const t = await getTranslations("SellerCommon");
  return (
    <div
      className="space-y-6 rounded-[20px] bg-[#f4f5f8] p-4 sm:p-6 dark:bg-background"
      role="status"
      aria-busy="true"
      aria-label={t("loading")}
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <div className="h-3 w-24 rounded-[4px] bg-muted" />
          <div className="h-7 w-52 rounded-[4px] bg-muted" />
          <div className="h-3 w-64 rounded-[4px] bg-muted" />
        </div>
        <div className="flex gap-2">
          <div className="h-10 w-36 rounded-[8px] bg-muted" />
          <div className="h-10 w-32 rounded-[8px] bg-muted" />
        </div>
      </div>

      <div className="rounded-[16px] border border-border bg-card p-2">
        <div className="grid grid-cols-1 gap-px overflow-hidden rounded-[8px] bg-border sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="bg-card p-5">
              <div className="h-3 w-24 rounded-[4px] bg-muted" />
              <div className="mt-2 h-7 w-28 rounded-[4px] bg-muted" />
              <div className="mt-3 h-3 w-20 rounded-[4px] bg-muted" />
            </div>
          ))}
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.55fr_1fr]">
        <div className="h-80 rounded-[16px] border border-border bg-card" />
        <div className="h-80 rounded-[16px] border border-border bg-card" />
      </div>
    </div>
  );
}
