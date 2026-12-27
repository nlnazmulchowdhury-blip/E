import Link from "next/link";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  ChevronRight,
  Clock,
  Minus,
  Package,
  Plus,
  ReceiptText,
  ShoppingBag,
  Store,
  Ticket,
  Truck,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { resolveSellerProfile } from "@/lib/seller-context";
import { dateLocaleFor, formatBDT, formatDate } from "@/lib/format";
import { getSellerAnalytics } from "@/lib/seller-analytics";
import { computeSellerTier, TIER_BENEFITS } from "@/lib/seller-tier";
import type { OrderStatus } from "@/lib/order-status";
import { Button } from "@/components/ui/button";
import { DonutChart } from "@/components/seller/report-charts";
import { SalesAreaChart, Sparkline } from "@/components/seller/dashboard-charts";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

// নতুন লেআউট (নিউট্রাল ক্যানভাস + হেয়ারলাইন ডিভাইডার) রেখে আগের রঙিন প্যালেট ফেরত
const ICON_STROKE = 1.75;
const CANVAS = "bg-[#f4f5f8] dark:bg-background";
// min-w-0: গ্রিড ট্র্যাকের ভিতরে লম্বা টাইটেল যেন কার্ড/পেজ চওড়া করে না ফেলে
const SURFACE = "min-w-0 rounded-[16px] border border-border bg-card";
const INNER = "rounded-[8px]";
const HOVER_ROW = "transition-colors duration-200 ease-out hover:bg-[#f4f5f8] dark:hover:bg-white/5";
const LINK_ACTION =
  "group inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-navy transition-colors duration-200 ease-out hover:text-navy/70";

const TONES = {
  amber:
    "bg-primary text-warning-hover ring-primary/70 dark:bg-warning/10 dark:text-primary dark:ring-warning/20",
  sky: "bg-info-soft text-info ring-info/70 dark:bg-info/10 dark:text-info dark:ring-info/20",
  violet:
    "bg-secondary-soft text-secondary ring-secondary/70 dark:bg-secondary/10 dark:text-secondary dark:ring-secondary/20",
  emerald:
    "bg-success-soft text-success ring-success/70 dark:bg-success/10 dark:text-success dark:ring-success/20",
} as const;

// KPI কার্ডের আইকনে শুধু রং, ব্যাকগ্রাউন্ড নেই
const KPI_ICON_TONES = {
  amber: "text-warning-hover dark:text-primary",
  sky: "text-info dark:text-info",
  violet: "text-secondary dark:text-secondary",
  emerald: "text-success dark:text-success",
} as const;

const STATUS_TONES: Record<string, string> = {
  PENDING: "bg-primary text-warning-hover dark:bg-warning/15 dark:text-primary",
  CONFIRMED: "bg-info-soft text-info-hover dark:bg-info/15 dark:text-info",
  PROCESSING: "bg-info-soft text-info-hover dark:bg-info/15 dark:text-info",
  PACKED: "bg-info-soft text-info-hover dark:bg-info/15 dark:text-info",
  SHIPPED: "bg-secondary-soft text-secondary-hover dark:bg-secondary/15 dark:text-secondary",
  DELIVERED: "bg-success-soft text-success-hover dark:bg-success/15 dark:text-success",
  CANCELLED: "bg-danger-soft text-danger-hover dark:bg-danger/15 dark:text-danger",
  RETURNED: "bg-primary text-warning-hover dark:bg-warning/15 dark:text-primary",
  REFUNDED: "bg-muted text-foreground dark:bg-secondary/15 dark:text-disabled",
};

export async function generateMetadata() {
  const t = await getTranslations("SellerDashboard");
  return { title: t("title") };
}

function pctChange(current: number, previous: number) {
  if (previous === 0) return current > 0 ? 100 : 0;
  return ((current - previous) / previous) * 100;
}

type Kpi = {
  key: string;
  label: string;
  value: string;
  change: number;
  icon: LucideIcon;
  tone: keyof typeof TONES;
  spark: number[] | null;
  sparkColor: string;
};

type QuickLink = {
  href: string;
  title: string;
  desc: string;
  icon: LucideIcon;
  tone: keyof typeof TONES;
};

export default async function SellerDashboardPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const locale = await getLocale();
  const dateLocale = dateLocaleFor(locale);

  const profile = await resolveSellerProfile(session);
  if (!profile || profile.status !== "APPROVED" || !profile.shop) {
    redirect("/access-denied");
  }

  const sellerId = profile.id;
  const tier = await computeSellerTier(sellerId);
  const tierInfo = TIER_BENEFITS[tier as keyof typeof TIER_BENEFITS];
  const t = await getTranslations("SellerDashboard");
  const tStatus = await getTranslations("OrderStatus");

  const [analytics, recentOrders, pendingProductCount] = await Promise.all([
    getSellerAnalytics(sellerId, "30d", dateLocale),
    prisma.order.findMany({
      where: { sellerId, parentId: { not: null } },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: {
        id: true,
        orderNumber: true,
        status: true,
        subtotal: true,
        createdAt: true,
        user: { select: { name: true } },
        items: { select: { quantity: true } },
      },
    }),
    prisma.product.count({
      where: { sellerId, deletedAt: null, status: "PENDING" },
    }),
  ]);

  const salesSeries = analytics.series.map((p) => p.sales);
  const ordersSeries = analytics.series.map((p) => p.orders);

  const kpis: Kpi[] = [
    {
      key: "sales",
      label: t("totalRevenue"),
      value: formatBDT(analytics.netSales),
      change: pctChange(analytics.netSales, analytics.prevNetSales),
      icon: Wallet,
      tone: "amber",
      spark: salesSeries,
      sparkColor: "#f59e0b",
    },
    {
      key: "orders",
      label: t("totalOrders"),
      value: String(analytics.totalOrders),
      change: pctChange(analytics.totalOrders, analytics.prevOrders),
      icon: ShoppingBag,
      tone: "sky",
      spark: ordersSeries,
      sparkColor: "#2F80ED",
    },
    {
      key: "aov",
      label: t("averageOrderValue"),
      value: formatBDT(Math.round(analytics.averageOrderValue)),
      change: pctChange(analytics.averageOrderValue, analytics.prevAOV),
      icon: ReceiptText,
      tone: "violet",
      spark: analytics.series.map((p) => (p.orders > 0 ? p.sales / p.orders : 0)),
      sparkColor: "#6B7280",
    },
    {
      key: "customers",
      label: t("totalCustomers"),
      value: String(analytics.customers),
      change: pctChange(analytics.customers, analytics.prevCustomers),
      icon: Users,
      tone: "emerald",
      spark: null,
      sparkColor: "#16A34A",
    },
  ];

  const breakdown = analytics.orderStatusBreakdown;
  // ডোনাটের আগের রঙিন স্লাইসগুলো ফেরত
  const statusItems = [
    { key: "PENDING", value: breakdown.pending, color: "#f59e0b" },
    { key: "PROCESSING", value: breakdown.processing, color: "#2F80ED" },
    { key: "SHIPPED", value: breakdown.shipped, color: "#2F80ED" },
    { key: "DELIVERED", value: breakdown.delivered, color: "#16A34A" },
    { key: "CANCELLED", value: breakdown.cancelled, color: "#ef4444" },
    { key: "RETURNED", value: breakdown.returned, color: "#EF4444" },
  ].map((item) => ({
    label: tStatus(item.key as OrderStatus),
    value: item.value,
    color: item.color,
  }));
  const statusTotal = statusItems.reduce((sum, item) => sum + item.value, 0);

  const chartPoints = analytics.series.map((p) => ({
    label: p.label,
    sales: p.sales,
    orders: p.orders,
  }));

  const topProducts = analytics.bestProducts.slice(0, 5);

  const quickLinks: QuickLink[] = [
    {
      href: "/seller/products/new",
      title: t("newProduct"),
      desc: t("quickAddProductDesc"),
      icon: Plus,
      tone: "amber",
    },
    {
      href: "/seller/shipping",
      title: t("manageShipping"),
      desc: t("quickShippingDesc"),
      icon: Truck,
      tone: "sky",
    },
    {
      href: "/seller/coupons",
      title: t("createCoupon"),
      desc: t("quickCouponDesc"),
      icon: Ticket,
      tone: "violet",
    },
    {
      href: "/seller/earnings",
      title: t("earningsWallet"),
      desc: t("quickEarningsDesc"),
      icon: Wallet,
      tone: "emerald",
    },
  ];

  return (
    <div className={cn("space-y-6 rounded-[20px] p-4 sm:p-6", CANVAS)}>
      {/* হেডার — আগের নেভি হিরো */}
      <section className="relative overflow-hidden rounded-[16px] bg-navy px-5 py-6 text-white sm:px-7 sm:py-7">
        <span className="pointer-events-none absolute -right-16 -top-20 size-64 rounded-full bg-primary/25 blur-3xl" />
        <span className="pointer-events-none absolute -bottom-24 right-40 size-56 rounded-full bg-white/5 blur-2xl" />
        <div className="relative flex flex-wrap items-start justify-between gap-5">
          <div className="min-w-0">
            <h1 className="break-words text-2xl font-bold leading-tight sm:text-3xl">
              {t("greeting")}, {profile.shop.name}
            </h1>
            <p className="mt-1 text-sm text-white/80">Tier: {tier} · Commission {tierInfo.commission}% · Payout in {tierInfo.payoutDays} day(s)</p>
            {pendingProductCount > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-white/70">
                <span className="inline-flex items-center gap-1.5 text-primary">
                  <Clock className="size-4" strokeWidth={ICON_STROKE} />
                  {t("productPending", { count: pendingProductCount })}
                </span>
              </div>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              asChild
              className="h-10 rounded-[8px] bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors duration-200 ease-out hover:bg-primary/90"
            >
              <Link href="/seller/products/new">
                <Plus className="size-4" strokeWidth={ICON_STROKE} />
                {t("newProduct")}
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              className="h-10 rounded-[8px] border-white/25 bg-white/5 px-4 text-sm font-medium text-white transition-colors duration-200 ease-out hover:bg-white/10 hover:text-white"
            >
              <Link href={`/shops/${profile.shop.slug}`}>
                <Store className="size-4" strokeWidth={ICON_STROKE} />
                {t("viewShop")}
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {/* মূল পরিসংখ্যান — এক সারফেস, ১px হেয়ারলাইন ডিভাইডার, আগের টোন রঙ */}
      <section className={cn("p-2", SURFACE)}>
        <div
          className={cn(
            "grid grid-cols-2 gap-px overflow-hidden bg-border xl:grid-cols-4",
            INNER
          )}
        >
          {kpis.map((kpi) => {
            const Icon = kpi.icon;
            const up = kpi.change > 0.05;
            const down = kpi.change < -0.05;
            return (
              <div key={kpi.key} className="min-w-0 bg-card p-3 sm:p-4 lg:p-5">
                <div className="flex items-start justify-between gap-2 sm:gap-3">
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-muted-foreground sm:text-xs">
                      {kpi.label}
                    </p>
                    <p className="mt-1 truncate text-lg font-bold leading-tight tracking-tight sm:text-2xl">
                      {kpi.value}
                    </p>
                  </div>
                  <span
                    className={cn(
                      "grid size-8 shrink-0 place-items-center sm:size-10",
                      KPI_ICON_TONES[kpi.tone]
                    )}
                  >
                    <Icon className="size-4 sm:size-5" strokeWidth={ICON_STROKE} />
                  </span>
                </div>
                <div className="mt-2 flex items-end justify-between gap-2 sm:mt-3">
                  <div className="min-w-0">
                    <span
                      className={cn(
                        "inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold sm:px-2 sm:text-[11px]",
                        up
                          ? "text-success-hover dark:text-success"
                          : down
                            ? "text-danger-hover dark:text-danger"
                            : "text-muted-foreground"
                      )}
                    >
                      {up ? (
                        <ArrowUpRight className="size-3.5 sm:size-4" strokeWidth={ICON_STROKE} />
                      ) : down ? (
                        <ArrowDownRight className="size-3.5 sm:size-4" strokeWidth={ICON_STROKE} />
                      ) : (
                        <Minus className="size-3.5 sm:size-4" strokeWidth={ICON_STROKE} />
                      )}
                      {Math.abs(kpi.change).toFixed(1)}%
                    </span>
                    <p className="mt-1 truncate text-[10px] text-muted-foreground sm:text-[11px]">
                      {t("vsPrevious")}
                    </p>
                  </div>
                  {/* ফোনে কার্ড সরু — স্পার্কলাইন শুধু ট্যাব/ডেস্কটপে */}
                  {kpi.spark && (
                    <span className="hidden sm:block">
                      <Sparkline values={kpi.spark} color={kpi.sparkColor} />
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* চার্ট — দুটি আলাদা সেকশন, আগের অ্যাম্বার/স্কাই রং */}
      <div className="grid gap-6 xl:grid-cols-[1.55fr_1fr]">
        <section className={cn(SURFACE, "p-5 sm:p-6")}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-base font-semibold">{t("salesPerformance")}</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                {t("salesPerformanceSubtitle")}
              </p>
            </div>
            <Link href="/seller/analytics" className={LINK_ACTION}>
              {t("reportDetails")}
              <ArrowRight
                className="size-4 transition-transform duration-200 ease-out group-hover:translate-x-0.5"
                strokeWidth={ICON_STROKE}
              />
            </Link>
          </div>
          <div className="mt-5">
            <SalesAreaChart
              points={chartPoints}
              salesLabel={t("salesLegend")}
              ordersLabel={t("ordersLegend")}
              ariaLabel={t("salesPerformance")}
            />
          </div>
        </section>

        <section className={cn(SURFACE, "p-5 sm:p-6")}>
          <div>
            <h2 className="text-base font-semibold">{t("orderStatus")}</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              {t("salesPerformanceSubtitlePeriod")}
            </p>
          </div>
          <div className="mt-5">
            <DonutChart
              items={statusItems}
              centerLabel={t("totalOrders")}
              centerValue={String(statusTotal)}
              ariaLabel={t("orderStatus")}
            />
          </div>
        </section>
      </div>

      {/* সাম্প্রতিক অর্ডার ও সর্বাধিক বিক্রিত পণ্য */}
      <div className="grid gap-6 xl:grid-cols-[1.55fr_1fr]">
        <section className={cn("p-2", SURFACE)}>
          <div className="flex items-center justify-between gap-2 px-3 pb-2 pt-3">
            <h2 className="min-w-0 text-base font-semibold">{t("recentOrders")}</h2>
            <Link href="/seller/shipping" className={LINK_ACTION}>
              {t("seeAll")}
              <ArrowRight
                className="size-4 transition-transform duration-200 ease-out group-hover:translate-x-0.5"
                strokeWidth={ICON_STROKE}
              />
            </Link>
          </div>
          {recentOrders.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 px-3 py-10 text-center">
              <ShoppingBag
                className="size-5 text-muted-foreground"
                strokeWidth={ICON_STROKE}
              />
              <p className="text-sm text-muted-foreground">{t("noOrders")}</p>
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {recentOrders.map((order) => {
                const itemCount = order.items.reduce((sum, item) => sum + item.quantity, 0);
                const customer = order.user?.name ?? t("customerFallback");
                return (
                  <li key={order.id}>
                    <Link
                      href={`/seller/shipping/${order.id}`}
                      className={cn("flex items-center gap-3 px-3 py-3", INNER, HOVER_ROW)}
                    >
                      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-navy/5 text-xs font-semibold text-navy dark:bg-white/10 dark:text-white">
                        {customer.charAt(0)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="flex items-baseline gap-2 text-sm font-semibold">
                          <span className="truncate">{customer}</span>
                          <span className="hidden shrink-0 font-mono text-[11px] font-normal text-muted-foreground sm:inline">
                            #{order.orderNumber}
                          </span>
                        </p>
                        <p className="mt-1 truncate text-xs text-muted-foreground">
                          {t("itemsCount", { count: itemCount })} ·{" "}
                          {formatDate(order.createdAt, dateLocale)}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-2">
                        <p className="text-sm font-semibold">{formatBDT(order.subtotal)}</p>
                        <span
                          className={cn(
                            "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold",
                            STATUS_TONES[order.status] ?? "bg-muted text-muted-foreground"
                          )}
                        >
                          {tStatus(order.status as OrderStatus)}
                        </span>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className={cn("p-2", SURFACE)}>
          <div className="flex items-center justify-between gap-2 px-3 pb-2 pt-3">
            <h2 className="min-w-0 text-base font-semibold">{t("topSellingProducts")}</h2>
            <Link href="/seller/products" className={LINK_ACTION}>
              {t("viewAll")}
              <ArrowRight
                className="size-4 transition-transform duration-200 ease-out group-hover:translate-x-0.5"
                strokeWidth={ICON_STROKE}
              />
            </Link>
          </div>
          {topProducts.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 px-3 py-10 text-center">
              <Package className="size-5 text-muted-foreground" strokeWidth={ICON_STROKE} />
              <p className="text-sm font-medium">{t("noSales")}</p>
              <p className="max-w-xs text-xs text-muted-foreground">{t("noSalesHint")}</p>
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {topProducts.map((product, index) => (
                <li key={product.productId} className="flex items-center gap-3 px-3 py-3">
                  <span className="w-5 shrink-0 text-xs font-semibold tabular-nums text-navy dark:text-white">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span
                    className={cn(
                      "grid size-10 shrink-0 place-items-center overflow-hidden border border-border bg-muted",
                      INNER
                    )}
                  >
                    {product.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={product.imageUrl}
                        alt=""
                        className="size-full object-cover"
                      />
                    ) : (
                      <Package className="size-4 text-muted-foreground" strokeWidth={ICON_STROKE} />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium" title={product.title}>
                      {product.title}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {t("soldCount", { count: product.quantity })}
                    </p>
                  </div>
                  <span className="shrink-0 text-sm font-semibold">
                    {formatBDT(product.revenue)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* দ্রুত কাজ — এক সারফেস, চার ভাগে ডিভাইডার; আগের রঙিন আইকন টাইল */}
      <section className={cn("p-2", SURFACE)}>
        <h2 className="px-3 pb-2 pt-3 text-base font-semibold">{t("quickActions")}</h2>
        <div
          className={cn(
            "grid grid-cols-1 gap-px overflow-hidden bg-border sm:grid-cols-2 xl:grid-cols-4",
            INNER
          )}
        >
          {quickLinks.map((link) => {
            const Icon = link.icon;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={cn("flex min-w-0 items-center gap-3 bg-card p-4", HOVER_ROW)}
              >
                <span
                  className={cn(
                    "grid size-10 shrink-0 place-items-center rounded-[8px] ring-1",
                    TONES[link.tone]
                  )}
                >
                  <Icon className="size-5" strokeWidth={ICON_STROKE} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">{link.title}</p>
                  <p className="mt-1 truncate text-xs text-muted-foreground">{link.desc}</p>
                </div>
                <ChevronRight
                  className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 ease-out group-hover:translate-x-0.5"
                  strokeWidth={ICON_STROKE}
                />
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
