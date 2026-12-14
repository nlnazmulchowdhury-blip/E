// সেলার কুপন ম্যানেজমেন্ট পেজের স্কেলেটন — স্ট্যাট কার্ড, tạo কুপন ফর্ম, তালিকা skeleton।
import { getTranslations } from "next-intl/server";

export default async function SellerCouponsLoading() {
  const t = await getTranslations("SellerCommon");
  return (
    <div className="space-y-8 animate-pulse" role="status" aria-busy="true" aria-label={t("loading")}>
      <div className="mb-6 rounded-xl border bg-card p-5">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-2">
            <div className="h-3 w-24 rounded bg-muted" />
            <div className="h-6 w-full rounded bg-muted" />
          </div>
          <div className="space-y-2">
            <div className="h-3 w-16 rounded bg-muted" />
            <div className="h-6 w-full rounded bg-muted" />
          </div>
        </div>
      </div>

      <div className="mb-6 rounded-xl border bg-card p-5">
        <div className="grid gap-3">
          <div className="h-3 w-20 rounded bg-muted" />
          <div className="h-9 w-full rounded-md bg-muted" />
          <div className="h-3 w-14 rounded bg-muted" />
          <div className="h-9 w-full rounded-md bg-muted" />
        </div>
      </div>

      <div className="mb-6 rounded-xl border bg-card p-5">
        <div className="flex items-center gap-2">
          <div className="size-4 rounded bg-muted" />
          <div className="h-3 w-32 rounded bg-muted" />
        </div>
        <div className="mt-3 max-w-56 space-y-2">
          <div className="h-3 w-28 rounded bg-muted" />
          <div className="h-10 w-full rounded-xl bg-muted" />
        </div>
      </div>

      <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="rounded-xl border bg-card p-4">
            <div className="h-3 w-20 rounded bg-muted" />
            <div className="h-5 w-16 rounded bg-muted" />
          </div>
        ))}
      </div>

      <div className="mb-6 rounded-xl border bg-card p-5">
        <div className="grid gap-3">
          <div className="h-3 w-16 rounded bg-muted" />
          <div className="h-9 w-full rounded-md bg-muted" />
          <div className="h-3 w-14 rounded bg-muted" />
          <div className="h-9 w-full rounded-md bg-muted" />
        </div>
      </div>

      <div className="mb-6 rounded-xl border bg-card p-5">
        <div className="flex items-center gap-3 pt-1">
          <div className="h-9 w-40 rounded-md bg-muted" />
          <div className="h-9 w-20 rounded-md bg-muted" />
        </div>
        <div className="mt-3 max-w-56 space-y-2">
          <div className="h-3 w-28 rounded bg-muted" />
          <div className="h-10 w-full rounded-xl bg-muted" />
        </div>
      </div>

      <div className="mb-6 rounded-xl border bg-card p-5">
        <div className="space-y-2">
          <div className="h-3 w-24 rounded bg-muted" />
          <div className="h-6 w-full rounded bg-muted" />
        </div>
      </div>

      <div className="flex items-center gap-3 pt-1">
        <div className="h-9 w-40 rounded-md bg-muted" />
        <div className="h-9 w-20 rounded-md bg-muted" />
      </div>
    </div>
  );
}
