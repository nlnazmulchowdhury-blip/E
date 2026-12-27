import Link from "next/link";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { MapPin, ShoppingBag, AlertTriangle } from "lucide-react";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { resolveSellerProfile } from "@/lib/seller-context";
import { dateLocaleFor, formatBDT, formatDate } from "@/lib/format";
import { sellerNextStatuses, type OrderStatus } from "@/lib/order-status";
import { updateOrderStatusAction } from "@/lib/actions/orders";
import { packOrderForPickup, sendToSteadfast } from "@/lib/actions/seller-shipping";
import { CancelOrderButton } from "@/components/seller/cancel-order-button";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { enforceOrderSla, slaLevel, slaMessage } from "@/lib/sla";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const t = await getTranslations("SellerOrders");
  return { title: t("title") };
}

type TabKey = "new" | "toPack" | "toShip" | "completed";

const TABS: { key: TabKey; label: string; statuses: OrderStatus[] }[] = [
  { key: "new", label: "New", statuses: ["PENDING"] },
  { key: "toPack", label: "To Pack", statuses: ["CONFIRMED"] },
  { key: "toShip", label: "To Ship", statuses: ["PROCESSING", "PACKED"] },
  { key: "completed", label: "Completed", statuses: ["SHIPPED", "DELIVERED", "CANCELLED", "RETURNED", "REFUNDED"] },
];

export default async function SellerOrdersPage({
  searchParams,
}: {
  searchParams?: Promise<{ tab?: string; q?: string; page?: string }>;
}) {
  const sp = (await searchParams) ?? {};
  const session = await auth();
  if (!session?.user) redirect("/login");

  const profile = await resolveSellerProfile(session);
  if (!profile || profile.status !== "APPROVED" || !profile.shop) {
    redirect("/access-denied");
  }

  // SLA enforcement (auto-cancel 72h, penalty 48h)
  await enforceOrderSla();

  const t = await getTranslations("SellerOrders");
  const tStatus = await getTranslations("OrderStatus");
  const tAction = await getTranslations("OrderAction");
  const dateLocale = dateLocaleFor(await getLocale());

  const activeTab: TabKey = TABS.some((tab) => tab.key === sp.tab)
    ? (sp.tab as TabKey)
    : "new";
  const tabDef = TABS.find((tab) => tab.key === activeTab)!;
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

  const tabCounts = new Map<TabKey, number>();
  for (const tab of TABS) tabCounts.set(tab.key, 0);
  for (const order of orders) {
    for (const tab of TABS) {
      if (tab.statuses.includes(order.status as OrderStatus)) {
        tabCounts.set(tab.key, (tabCounts.get(tab.key) ?? 0) + 1);
      }
    }
  }

  let filtered = orders.filter((o) => tabDef.statuses.includes(o.status as OrderStatus));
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

  function buildHref(overrides: { tab?: string; page?: number }) {
    const params = new URLSearchParams();
    const tab = overrides.tab ?? activeTab;
    if (tab && tab !== "new") params.set("tab", tab);
    if (q) params.set("q", q);
    if (overrides.page && overrides.page > 1) params.set("page", String(overrides.page));
    const qs = params.toString();
    return qs ? `/seller/orders?${qs}` : "/seller/orders";
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">{t("title")}</h1>
      </div>

      {/* Tabs */}
      <div className="flex w-full gap-1.5 overflow-x-auto pb-1">
        {TABS.map((tab) => {
          const active = activeTab === tab.key;
          return (
            <Link
              key={tab.key}
              href={buildHref({ tab: tab.key, page: 1 })}
              className={cn(
                "flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                active
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-input text-muted-foreground hover:bg-primary/5 hover:text-foreground"
              )}
            >
              {tab.label}
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 text-[10px] tabular-nums",
                  active ? "bg-primary/15" : "bg-muted"
                )}
              >
                {tabCounts.get(tab.key) ?? 0}
              </span>
            </Link>
          );
        })}
      </div>

      <form method="get" action="/seller/orders" className="flex gap-2">
        {activeTab !== "new" && <input type="hidden" name="tab" value={activeTab} />}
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
            const level = slaLevel(order.createdAt);
            const showSla = activeTab !== "completed";
            return (
              <div key={order.id} className="rounded-2xl border bg-card p-4 shadow-sm sm:p-5">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="break-all font-medium">{order.orderNumber}</p>
                      <span
                        className={cn(
                          "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold",
                          "bg-muted text-muted-foreground"
                        )}
                      >
                        {tStatus(order.status as OrderStatus)}
                      </span>
                      {showSla && level !== "ok" && (
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold",
                            level === "warn" && "text-warning-hover",
                            level === "miss" && "text-danger-hover",
                            level === "cancel" && "text-danger-hover"
                          )}
                        >
                          <AlertTriangle className="size-3" />
                          {slaMessage(order.createdAt)}
                        </span>
                      )}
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
                    {activeTab === "new" && next.includes("CONFIRMED") && (
                      <form action={updateOrderStatusAction.bind(null, order.id, "CONFIRMED")}>
                        <Button type="submit" size="sm">
                          {tAction("CONFIRMED")}
                        </Button>
                      </form>
                    )}
                    {activeTab === "toPack" && (
                      <>
                        <form action={packOrderForPickup.bind(null, order.id)}>
                          <Button type="submit" size="sm">
                            Pack
                          </Button>
                        </form>
                      </>
                    )}
                    {activeTab === "toShip" && (
                      <>
                        <form action={sendToSteadfast.bind(null, order.id)}>
                          <Button type="submit" size="sm">
                            Send to Steadfast
                          </Button>
                        </form>
                      </>
                    )}
                    {next.includes("CANCELLED") && activeTab !== "completed" && (
                      <CancelOrderButton orderId={order.id} />
                    )}
                    <Button asChild size="sm" variant="outline">
                      <Link href={`/seller/shipping/label/${order.id}`}>Print Label</Link>
                    </Button>
                    <Button asChild size="sm" variant="outline">
                      <Link href={`/seller/orders/invoice/${order.id}`}>Download Invoice</Link>
                    </Button>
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
