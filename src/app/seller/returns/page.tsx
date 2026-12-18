import Link from "next/link";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { RotateCcw } from "lucide-react";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { resolveSellerProfile } from "@/lib/seller-context";
import { dateLocaleFor, formatBDT, formatDate } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const t = await getTranslations("SellerReturns");
  return { title: t("title") };
}

const RETURN_STATUSES = ["REQUESTED", "APPROVED", "REJECTED", "REFUNDED"] as const;
type ReturnStatus = (typeof RETURN_STATUSES)[number];

const STATUS_TONES: Record<string, string> = {
  REQUESTED: "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
  APPROVED: "bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300",
  REJECTED: "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300",
  REFUNDED: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
};

export default async function SellerReturnsPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const profile = await resolveSellerProfile(session);
  if (!profile || profile.status !== "APPROVED" || !profile.shop) {
    redirect("/access-denied");
  }

  const t = await getTranslations("SellerReturns");
  const dateLocale = dateLocaleFor(await getLocale());

  // এই সেলারের অর্ডারগুলোর রিটার্ন রিকোয়েস্ট
  const requests = await prisma.returnRequest.findMany({
    where: { order: { sellerId: profile.id } },
    include: {
      order: { select: { id: true, orderNumber: true, status: true } },
      orderItem: { select: { title: true, price: true, quantity: true, variantName: true } },
      user: { select: { name: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">{t("title")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t("subtitle")}</p>
      </div>

      <p className="text-xs text-muted-foreground">{t("requestCount", { count: requests.length })}</p>

      {requests.length === 0 ? (
        <p className="rounded-xl border bg-card px-4 py-10 text-center text-sm text-muted-foreground">
          <RotateCcw className="mx-auto mb-2 size-8 opacity-40" />
          {t("empty")}
        </p>
      ) : (
        <>
          <p className="rounded-lg bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
            {t("note")}
          </p>
          <div className="space-y-3">
            {requests.map((r) => {
              const status = RETURN_STATUSES.includes(r.status as ReturnStatus)
                ? (r.status as ReturnStatus)
                : "REQUESTED";
              const itemTotal = Number(r.orderItem.price) * r.orderItem.quantity;
              return (
                <div key={r.id} className="rounded-2xl border bg-card p-4 shadow-sm sm:p-5">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-medium">
                          {r.orderItem.title}
                          {r.orderItem.variantName ? ` (${r.orderItem.variantName})` : ""} ×
                          {r.orderItem.quantity}
                        </p>
                        <span
                          className={cn(
                            "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold",
                            STATUS_TONES[status] ?? "bg-muted text-muted-foreground"
                          )}
                        >
                          {t(status)}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {t("orderLabel")}: {r.order.orderNumber} · {r.user?.name ?? "—"} ·{" "}
                        {formatDate(r.createdAt, dateLocale)}
                      </p>
                      <p className="text-sm">
                        <span className="text-muted-foreground">{t("reasonLabel")}: </span>
                        {r.reason}
                      </p>
                      {r.details && (
                        <p className="text-xs text-muted-foreground">{r.details}</p>
                      )}
                      <p className="text-sm font-semibold">
                        {r.refundAmount != null
                          ? `${t("refundLabel")}: ${formatBDT(r.refundAmount)}`
                          : formatBDT(itemTotal)}
                      </p>
                    </div>

                    <div className="flex w-full flex-wrap items-center gap-2 lg:w-auto lg:justify-end">
                      <Button asChild size="sm" variant="outline">
                        <Link href={`/seller/shipping/${r.order.id}`}>{t("detail")}</Link>
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
