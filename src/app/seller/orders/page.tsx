import Link from "next/link";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { MapPin, ShoppingBag } from "lucide-react";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { resolveSellerProfile } from "@/lib/seller-context";
import { dateLocaleFor, formatBDT, formatDate } from "@/lib/format";
import { sellerNextStatuses, type OrderStatus } from "@/lib/order-status";
import { updateOrderStatusAction } from "@/lib/actions/orders";
import { CancelOrderButton } from "@/components/seller/cancel-order-button";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const t = await getTranslations("SellerOrders");
  return { title: t("title") };
}

const STATUS_FILTERS: OrderStatus[] = [
  "PENDING",
  "CONFIRMED",
  "PROCESSING",
  "PACKED",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
  "RETURNED",
  "REFUNDED",
];

const STATUS_TONES: Record<string, string> = {
  PENDING: "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
  CONFIRMED: "bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300",
  PROCESSING: "bg-indigo-100 text-indigo-800 dark:bg-indigo-500/15 dark:text-indigo-300",
  PACKED: "bg-indigo-100 text-indigo-800 dark:bg-indigo-500/15 dark:text-indigo-300",
  SHIPPED: "bg-violet-100 text-violet-800 dark:bg-violet-500/15 dark:text-violet-300",
  DELIVERED: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  CANCELLED: "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300",
  RETURNED: "bg-orange-100 text-orange-700 dark:bg-orange-500/15 dark:text-orange-300",
  REFUNDED: "bg-slate-100 text-slate-700 dark:bg-slate-500/15 dark:text-slate-300",
};

export default async function SellerOrdersPage({
  searchParams,
}: {
  searchParams?: Promise<{ status?: string; q?: string; page?: string }>;
}) {
  const sp = (await searchParams) ?? {};
  const session = await auth();
  if (!session?.user) redirect("/login");

  const profile = await resolveSellerProfile(session);
  if (!profile || profile.status !== "APPROVED" || !profile.shop) {
    redirect("/access-denied");
  }

  const t = await getTranslations("SellerOrders");
  const tStatus = await getTranslations("OrderStatus");
  const tAction = await getTranslations("OrderAction");
  const dateLocale = dateLocaleFor(await getLocale());

  const activeStatus = STATUS_FILTERS.includes(sp.status as OrderStatus)
    ? (sp.status as OrderStatus)
    : null;
  const q = (sp.q ?? "").trim();
  const page = Math.max(1, Number(sp.page) || 1);

  const orders = await prisma.order.findMany({
    where: { sellerId: profile.id, parentId: { not: null } },
    include: {
      items: { select: { quantity: true } },
      parent: {
        select: {
          orderNumber: true,
          shippingName: true,
          shippingAddress: true,
          paymentMethod: true,
        },
      },
      user: { select: { name: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 300,
  });

  // স্ট্যাটাসভিত্তিক গণনা — ফিল্টার পিলে দেখানোর জন্য
  const countByStatus = new Map<string, number>();
  for (const order of orders) {
    countByStatus.set(order.status, (countByStatus.get(order.status) ?? 0) + 1);
  }

  let filtered = activeStatus ? orders.filter((o) => o.status === activeStatus) : orders;
  if (q) {
    const needle = q.toLowerCase();
    filtered = filtered.filter(
      (o) =>
        o.orderNumber.toLowerCase().includes(needle) ||
        (o.user?.name ?? "").toLowerCase().includes(needle) ||
        (o.parent?.shippingName ?? "").toLowerCase().includes(needle)
    );
  }

  const pageSize = 20;
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const paged = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const statusFilters: { key: string; label: string; count: number }[] = [
    { key: "all", label: t("all"), count: orders.length },
    ...STATUS_FILTERS.map((status) => ({
      key: status,
      label: tStatus(status),
      count: countByStatus.get(status) ?? 0,
    })),
  ];

  function buildHref(overrides: { status?: string; page?: number }) {
    const params = new URLSearchParams();
    const status = overrides.status ?? activeStatus ?? undefined;
    if (status) params.set("status", status);
    if (q) params.set("q", q);
    if (overrides.page && overrides.page > 1) params.set("page", String(overrides.page));
    const qs = params.toString();
    return qs ? `/seller/orders?${qs}` : "/seller/orders";
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">{t("title")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t("subtitle")}</p>
      </div>

      {/* স্ট্যাটাস ফিল্টার + সার্চ */}
      <div className="space-y-3">
        <div className="-mx-4 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
          <div className="flex w-max gap-1.5">
            {statusFilters.map((filter) => {
              const active = (activeStatus ?? "all") === filter.key;
              return (
                <Link
                  key={filter.key}
                  href={buildHref({ status: filter.key === "all" ? "" : filter.key })}
                  className={cn(
                    "flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                    active
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-input text-muted-foreground hover:bg-primary/5 hover:text-foreground"
                  )}
                >
                  {filter.label}
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0.5 text-[10px] tabular-nums",
                      active ? "bg-primary/15" : "bg-muted"
                    )}
                  >
                    {filter.count}
                  </span>
                </Link>
              );
            })}
          </div>
        </div>

        <form method="get" action="/seller/orders" className="flex gap-2">
          {activeStatus && <input type="hidden" name="status" value={activeStatus} />}
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder={t("searchPlaceholder")}
            aria-label={t("searchPlaceholder")}
            className="h-9 min-w-0 flex-1 rounded-lg border border-input bg-transparent px-3 text-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          />
          <Button type="submit" size="sm" variant="outline" className="h-9 shrink-0">
            {t("search")}
          </Button>
        </form>
      </div>

      <p className="text-xs text-muted-foreground">{t("orderCount", { count: filtered.length })}</p>

      {paged.length === 0 ? (
        <p className="rounded-xl border bg-card px-4 py-10 text-center text-sm text-muted-foreground">
          <ShoppingBag className="mx-auto mb-2 size-8 opacity-40" />
          {orders.length === 0 ? t("emptyAll") : q ? t("emptySearch") : t("emptyStatus")}
        </p>
      ) : (
        <div className="space-y-3">
          {paged.map((order) => {
            const itemCount = order.items.reduce((sum, item) => sum + item.quantity, 0);
            const customer =
              order.parent?.shippingName ?? order.user?.name ?? t("customerFallback");
            const next = sellerNextStatuses(order.status);
            return (
              <div key={order.id} className="rounded-2xl border bg-card p-4 shadow-sm sm:p-5">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="break-all font-medium">{order.orderNumber}</p>
                      <span
                        className={cn(
                          "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold",
                          STATUS_TONES[order.status] ?? "bg-muted text-muted-foreground"
                        )}
                      >
                        {tStatus(order.status as OrderStatus)}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {customer} · {t("itemsCount", { count: itemCount })} ·{" "}
                      {formatDate(order.createdAt, dateLocale)}
                    </p>
                    {order.parent?.shippingAddress && (
                      <p className="flex items-start gap-1 text-[11px] text-muted-foreground">
                        <MapPin className="mt-0.5 size-3 shrink-0" />
                        <span className="line-clamp-2">{order.parent.shippingAddress}</span>
                      </p>
                    )}
                    <p className="pt-1 text-sm font-semibold">{formatBDT(order.subtotal)}</p>
                  </div>

                  <div className="flex w-full flex-wrap items-center gap-2 lg:w-auto lg:justify-end">
                    {next.includes("CONFIRMED") && (
                      <form action={updateOrderStatusAction.bind(null, order.id, "CONFIRMED")}>
                        <Button type="submit" size="sm">
                          {tAction("CONFIRMED")}
                        </Button>
                      </form>
                    )}
                    {next.includes("PROCESSING") && (
                      <form action={updateOrderStatusAction.bind(null, order.id, "PROCESSING")}>
                        <Button type="submit" size="sm">
                          {tAction("PROCESSING")}
                        </Button>
                      </form>
                    )}
                    {next.includes("CANCELLED") && <CancelOrderButton orderId={order.id} />}
                    <Button asChild size="sm" variant="outline">
                      <Link href={`/seller/shipping/${order.id}`}>{t("detail")}</Link>
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          {currentPage > 1 && (
            <Link
              href={buildHref({ page: currentPage - 1 })}
              className="rounded-md border px-3 py-1.5 text-sm hover:bg-muted"
            >
              {t("previous")}
            </Link>
          )}
          <span className="text-sm text-muted-foreground">
            {currentPage} / {totalPages}
          </span>
          {currentPage < totalPages && (
            <Link
              href={buildHref({ page: currentPage + 1 })}
              className="rounded-md border px-3 py-1.5 text-sm hover:bg-muted"
            >
              {t("next")}
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
