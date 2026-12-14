// সেলার ম CDT Marketing পেজের স্কেলেটন — ক্যাম্পেইন Creation, Performance কার্ড, এবং Campaign Table skeleton।
import { getTranslations } from "next-intl/server";

export default async function SellerMarketingLoading() {
  const t = await getTranslations("SellerCommon");
  return (
    <div className="space-y-8 animate-pulse" role="status" aria-busy="true" aria-label={t("loading")}>
      <div className="mb-4 h-8 w-48 rounded-md bg-muted" />

      <div className="mb-6 flex items-center justify-between">
        <div className="h-7 w-36 rounded bg-muted" />
        <div className="h-7 w-16 rounded bg-muted" />
      </div>

      <div className="mb-6 rounded-xl border bg-card p-5">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-2">
            <div className="h-3 w-20 rounded bg-muted" />
            <div className="h-6 w-full rounded bg-muted" />
          </div>
          <div className="space-y-2">
            <div className="h-3 w-14 rounded bg-muted" />
            <div className="h-6 w-3/4 rounded bg-muted" />
          </div>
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

      <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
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
        <div className="space-y-2">
          <div className="h-3 w-24 rounded bg-muted" />
          <div className="h-6 w-full rounded bg-muted" />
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

      <div className="flex items-center gap-3 pt-1">
        <div className="h-9 w-40 rounded-md bg-muted" />
        <div className="h-9 w-20 rounded-md bg-muted" />
      </div>
    </div>
  );
}
