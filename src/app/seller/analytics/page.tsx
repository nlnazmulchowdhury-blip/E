import Link from "next/link";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import {
  BarChart3,
  Banknote,
  Boxes,
  ShoppingBag,
  TrendingDown,
  TrendingUp,
  Users,
  Wallet,
  Package,
  Store,
  Repeat,
  Percent,
  Truck,
  PackageCheck,
} from "lucide-react";
import { auth } from "@/auth";
import { resolveSellerProfile } from "@/lib/seller-context";
import { dateLocaleFor, formatBDT, formatDate } from "@/lib/format";
import {
  ANALYTICS_GRANULARITIES,
  ANALYTICS_RANGES,
  defaultGranularity,
  getSellerAnalytics,
  parseAnalyticsGranularity,
  parseAnalyticsRange,
} from "@/lib/seller-analytics";
import { CancelledOrdersChart } from "@/components/seller/analytics-charts";
import { DonutChart, MultiLineChart } from "@/components/seller/report-charts";
import { AnalyticsExport } from "@/components/seller/analytics-export";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getTranslations("SellerAnalytics");
  return { title: t("title") };
}

function pctChange(current: number, previous: number) {
  if (previous === 0) return current > 0 ? 100 : 0;
  return ((current - previous) / previous) * 100;
}

function Sparkline({ values, color }: { values: number[]; color: string }) {
  const w = 80;
  const h = 28;
  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const range = max - min || 1;
  const step = values.length > 1 ? w / (values.length - 1) : 0;
  const points = values
    .map((v, i) => `${i * step},${h - ((v - min) / range) * h}`)
    .join(" ");
  return (
    <svg width={w} height={h} className="opacity-80" aria-hidden>
      <polyline points={points} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default async function SellerAnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string; from?: string; to?: string; granularity?: string; ptab?: string }>;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const t = await getTranslations("SellerAnalytics");
  const d = await getTranslations("SellerDashboard");
  const tRange = await getTranslations("AnalyticsRange");

  const profile = await resolveSellerProfile(session);
  if (!profile || profile.status !== "APPROVED" || !profile.shop) {
    redirect("/access-denied");
  }

  const sp = (await searchParams) ?? {};
  const locale = await getLocale();
  const dateLocale = dateLocaleFor(locale);
  const from = sp.from;
  const to = sp.to;
  const isCustom = !!(from && to);
  const range = isCustom ? "custom" : parseAnalyticsRange(sp.range);
  const granularity = parseAnalyticsGranularity(sp.granularity, range);
  const rangeLabel = isCustom
    ? `${formatDate(new Date(from + "T00:00:00"), dateLocale)} – ${formatDate(new Date(to + "T00:00:00"), dateLocale)}`
    : tRange(range as "today" | "7d" | "30d" | "90d" | "12w" | "12m" | "5y");
  const analytics = await getSellerAnalytics(profile.id, range, dateLocale, rangeLabel, from, to, granularity);

  const productTab: "top" | "revenue" | "low" =
    sp.ptab === "revenue" || sp.ptab === "low" ? sp.ptab : "top";

  const baseParams = new URLSearchParams();
  if (isCustom && from && to) {
    baseParams.set("from", from);
    baseParams.set("to", to);
  } else {
    baseParams.set("range", range);
  }
  const granularityHref = (value: string) => {
    const q = new URLSearchParams(baseParams);
    q.set("granularity", value);
    return `/seller/analytics?${q.toString()}`;
  };
  const productHref = (tab: string) => {
    const q = new URLSearchParams(baseParams);
    if (granularity !== defaultGranularity(range)) q.set("granularity", granularity);
    q.set("ptab", tab);
    return `/seller/analytics?${q.toString()}`;
  };

  const sparkSales = analytics.series.map((p) => p.sales);
  const salesChange = pctChange(analytics.netSales, analytics.prevNetSales);
  const ordersChange = pctChange(analytics.totalOrders, analytics.prevOrders);
  const productsChange = pctChange(analytics.productsSold, analytics.prevProductsSold);
  const earningsChange = pctChange(analytics.netEarnings, analytics.prevEarnings);

  const orderStatusItems = [
    { key: "pending", label: t("pending"), value: analytics.orderStatusBreakdown.pending, color: "#f59e0b" },
    { key: "processing", label: t("processing"), value: analytics.orderStatusBreakdown.processing, color: "#2F80ED" },
    { key: "shipped", label: d("shipped"), value: analytics.orderStatusBreakdown.shipped, color: "#16A34A" },
    { key: "delivered", label: t("delivered"), value: analytics.orderStatusBreakdown.delivered, color: "#6B7280" },
    { key: "cancelled", label: t("cancelledReturnedRefunded"), value: analytics.orderStatusBreakdown.cancelled, color: "#ef4444" },
    { key: "returned", label: d("returned"), value: analytics.orderStatusBreakdown.returned, color: "#EF4444" },
  ].map((item) => ({
    label: `${item.label} (${item.value})`,
    value: item.value,
    color: item.color,
  }));

  const categoryItems = analytics.categories.slice(0, 6).map((c, i) => ({
    label: `${c.name} (${c.share.toFixed(0)}%)`,
    value: c.revenue,
    color: ["#F59E0B", "#2F80ED", "#16A34A", "#6B7280", "#6B7280", "#16A34A"][i % 6],
  }));

  const returnRate =
    analytics.totalOrders > 0
      ? (analytics.orderStatusBreakdown.returned / analytics.totalOrders) * 100
      : 0;
  const cancellationRate =
    analytics.totalOrders > 0
      ? (analytics.orderStatusBreakdown.cancelled / analytics.totalOrders) * 100
      : 0;

  const chartPoints = analytics.series.map((p, i) => ({
    label: p.label,
    values: [p.sales, analytics.previousSales[i] ?? 0],
  }));
  const chartSeries = [
    { key: "this", label: d("thisPeriod"), color: "#F59E0B" },
    { key: "prev", label: d("previousPeriod"), color: "#9CA3AF" },
  ];

  const productRows =
    productTab === "revenue"
      ? analytics.revenueProducts
      : productTab === "low"
        ? analytics.lowProducts
        : analytics.bestProducts;
  const productMax = Math.max(...productRows.map((p) => p.revenue), 1);

  return (
    <>
      <style>{`
        @media print {
          body * { visibility: hidden; }
          #seller-analytics-report, #seller-analytics-report * { visibility: visible; }
          #seller-analytics-report { position: absolute; inset: 0 auto auto 0; width: 100%; padding: 0; }
          .analytics-no-print { display: none !important; }
          #seller-analytics-report { font-size: 10pt; }
          #seller-analytics-report section, #seller-analytics-report .rounded-xl, #seller-analytics-report table { break-inside: avoid; page-break-inside: avoid; }
          #seller-analytics-report svg { max-width: 100%; height: auto; }
          #seller-analytics-report * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          @page { size: A4 portrait; margin: 10mm; }
        }
      `}</style>

      <div id="seller-analytics-report" className="space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <BarChart3 className="size-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-2xl font-bold">{d("overviewTitle")}</h1>
            </div>
          </div>
          <AnalyticsExport analytics={analytics} />
        </div>

        {/* Filters */}
        <div className="analytics-no-print flex flex-wrap items-center gap-2" aria-label={t("filterLabel")}>
          <DateRangePicker
            from={from}
            to={to}
            basePath="/seller/analytics"
            minDate={profile.createdAt.toISOString().slice(0, 10)}
            maxDate={new Date().toISOString().slice(0, 10)}
          />
          {ANALYTICS_RANGES.map((option) => (
            <Link
              key={option.value}
              href={`/seller/analytics?range=${option.value}`}
              className={cn(
                "rounded-full border px-3 py-1.5 text-sm font-medium transition-colors",
                range === option.value
                  ? "border-primary bg-primary text-primary-foreground"
                  : "bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground"
              )}
              aria-current={range === option.value ? "page" : undefined}
            >
              {tRange(option.value)}
            </Link>
          ))}
        </div>

        {/* Statistics cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard
            icon={<Wallet className="size-5" />}
            iconBg="text-warning-hover"
            label={t("totalSales")}
            value={formatBDT(analytics.netSales)}
            previous={t("previousPeriodValue", { value: formatBDT(analytics.prevNetSales) })}
            change={salesChange}
            spark={<Sparkline values={sparkSales} color="#F59E0B" />}
          />
          <MetricCard
            icon={<ShoppingBag className="size-5" />}
            iconBg="text-info"
            label={t("totalOrders")}
            value={String(analytics.totalOrders)}
            previous={t("previousPeriodValue", { value: String(analytics.prevOrders) })}
            change={ordersChange}
            spark={<Sparkline values={analytics.series.map((p) => p.orders)} color="#2F80ED" />}
          />
          <MetricCard
            icon={<Boxes className="size-5" />}
            iconBg="text-success"
            label={t("productsSold")}
            value={String(analytics.productsSold)}
            previous={t("previousPeriodValue", { value: String(analytics.prevProductsSold) })}
            change={productsChange}
            spark={<Sparkline values={analytics.series.map((p) => p.orders)} color="#16A34A" />}
          />
          <MetricCard
            icon={<Banknote className="size-5" />}
            iconBg="text-secondary"
            label={t("totalEarnings")}
            value={formatBDT(analytics.netEarnings)}
            previous={t("previousPeriodValue", { value: formatBDT(analytics.prevEarnings) })}
            change={earningsChange}
            spark={<Sparkline values={sparkSales} color="#6B7280" />}
          />
        </div>

        {/* Sales Performance + Order Analytics */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <section className="rounded-xl border bg-card p-5 lg:col-span-2">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <TrendingUp className="size-5 text-primary" />
                <h2 className="font-semibold">{d("salesPerformance")}</h2>
              </div>
              <span className="text-sm font-semibold">{formatBDT(analytics.netSales)}</span>
            </div>
            <div className="analytics-no-print mb-3 inline-flex flex-wrap rounded-lg border bg-muted/40 p-1">
              {ANALYTICS_GRANULARITIES.map((g) => (
                <Link
                  key={g.value}
                  href={granularityHref(g.value)}
                  className={cn(
                    "rounded-md px-3 py-1 text-xs font-medium transition-colors",
                    granularity === g.value
                      ? "bg-card text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                  aria-current={granularity === g.value ? "page" : undefined}
                >
                  {t(g.value)}
                </Link>
              ))}
            </div>
            <MultiLineChart series={chartSeries} points={chartPoints} area ariaLabel={t("salesChartLabel")} />
          </section>
          <section className="rounded-xl border bg-card p-5">
            <div className="mb-3 flex items-center gap-2">
              <Package className="size-5 text-primary" />
              <h2 className="font-semibold">{d("orderStatus")}</h2>
            </div>
            <DonutChart
              items={orderStatusItems}
              centerLabel={t("totalOrders")}
              centerValue={String(analytics.totalOrders)}
              ariaLabel={d("orderStatus")}
            />
          </section>
        </div>

        {/* Product Analytics */}
        <section className="rounded-xl border bg-card p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Store className="size-5 text-primary" />
              <h2 className="font-semibold">{t("productAnalytics")}</h2>
            </div>
            <Link href="/seller/products" className="text-sm font-medium text-primary hover:underline">
              {t("viewAllProducts")} →
            </Link>
          </div>
          <div className="analytics-no-print mb-3 inline-flex flex-wrap rounded-lg border bg-muted/40 p-1">
            {[
              { key: "top", label: t("topSelling") },
              { key: "revenue", label: t("highestRevenue") },
              { key: "low", label: t("lowPerforming") },
            ].map((tab) => (
              <Link
                key={tab.key}
                href={productHref(tab.key)}
                className={cn(
                  "rounded-md px-3 py-1 text-xs font-medium transition-colors",
                  productTab === tab.key
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                )}
                aria-current={productTab === tab.key ? "page" : undefined}
              >
                {tab.label}
              </Link>
            ))}
          </div>
          {productRows.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              {productTab === "low" ? t("noLowProducts") : t("noSales")}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-8">#</TableHead>
                    <TableHead>{t("colProduct")}</TableHead>
                    <TableHead className="text-right">{t("colSold")}</TableHead>
                    <TableHead className="text-right">{t("colRevenue")}</TableHead>
                    <TableHead className="w-24">{d("colPerformance")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {productRows.map((product, i) => (
                    <TableRow key={product.productId}>
                      <TableCell>{i + 1}</TableCell>
                      <TableCell>
                        <div className="flex min-w-40 items-center gap-2">
                          {product.imageUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={product.imageUrl} alt="" className="size-8 rounded object-cover" />
                          ) : (
                            <span className="flex size-8 items-center justify-center rounded bg-muted text-muted-foreground">
                              <Package className="size-4" />
                            </span>
                          )}
                          <span className="max-w-48 truncate font-medium">{product.title}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-right">{product.quantity}</TableCell>
                      <TableCell className="text-right font-semibold">{formatBDT(product.revenue)}</TableCell>
                      <TableCell>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full rounded-full bg-primary"
                            style={{ width: `${Math.min(100, (product.revenue / productMax) * 100)}%` }}
                          />
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </section>

        {/* Earnings Analytics + Performance Analytics */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <section className="rounded-xl border bg-card p-5">
            <div className="mb-4 flex items-center gap-2">
              <Wallet className="size-5 text-primary" />
              <h2 className="font-semibold">{t("earningsAnalytics")}</h2>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <MiniStat label={t("grossSales")} value={formatBDT(analytics.grossSales)} />
              <MiniStat label={d("platformCommission")} value={formatBDT(analytics.platformCommission)} tone="red" />
              <MiniStat label={t("refundDeduction")} value={formatBDT(analytics.refundAmount)} tone="red" />
              <MiniStat label={d("deliveryCharges")} value={formatBDT(analytics.deliveryCharges)} />
              <MiniStat label={t("netEarnings")} value={formatBDT(analytics.netEarnings)} tone="green" />
              <MiniStat label={t("withdrawableBalance")} value={formatBDT(analytics.withdrawableBalance)} tone="green" />
            </div>
            <div className="mt-3 rounded-lg bg-muted/40 p-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">{t("pendingWithdrawals")}</span>
                <span className="font-semibold">{formatBDT(analytics.pendingWithdrawals)}</span>
              </div>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">{t("earningsNote")}</p>
            <p className="mt-1 text-xs text-muted-foreground">{t("deliveryNote")}</p>
          </section>
          <section className="rounded-xl border bg-card p-5">
            <div className="mb-4 flex items-center gap-2">
              <BarChart3 className="size-5 text-primary" />
              <h2 className="font-semibold">{t("performanceAnalytics")}</h2>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <KpiCard
                label={t("orderCompletionRate")}
                value={`${analytics.orderCompletionRate.toFixed(1)}%`}
                icon={<PackageCheck className="size-4" />}
              />
              <KpiCard
                label={d("cancellationRate")}
                value={`${cancellationRate.toFixed(1)}%`}
                icon={<TrendingDown className="size-4" />}
              />
              <KpiCard label={d("returnRate")} value={`${returnRate.toFixed(1)}%`} icon={<Repeat className="size-4" />} />
              <KpiCard
                label={d("deliverySuccessRate")}
                value={`${analytics.deliverySuccessRate.toFixed(1)}%`}
                icon={<Truck className="size-4" />}
              />
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
              <div className="flex items-center justify-between rounded-lg bg-muted/40 p-3">
                <span className="text-muted-foreground">{d("averageOrderValue")}</span>
                <span className="font-semibold">{formatBDT(analytics.averageOrderValue)}</span>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-muted/40 p-3">
                <span className="text-muted-foreground">{t("conversionRate")}</span>
                <span className="font-semibold">{analytics.conversionRate.toFixed(1)}%</span>
              </div>
            </div>
          </section>
        </div>

        {/* Customer Analytics + Revenue by Category */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
          <section className="rounded-xl border bg-card p-5 lg:col-span-2">
            <div className="mb-4 flex items-center gap-2">
              <Users className="size-5 text-primary" />
              <h2 className="font-semibold">{d("customerAnalytics")}</h2>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <MiniStat label={t("totalCustomersLabel")} value={String(analytics.customers)} />
              <MiniStat label={d("newCustomers")} value={String(analytics.newCustomers)} tone="green" />
              <MiniStat label={d("returningCustomers")} value={String(analytics.returningCustomers)} />
              <MiniStat label={t("repeatPurchaseRate")} value={`${analytics.repeatPurchaseRate.toFixed(1)}%`} />
            </div>
            <div className="mt-3 rounded-lg bg-muted/40 p-3 text-xs text-muted-foreground">
              {d("customerGrowth")}:{" "}
              <span className="font-semibold text-foreground">{analytics.customerGrowth.toFixed(1)}%</span>
              {" • "}
              {d("customerRetention")}:{" "}
              <span className="font-semibold text-foreground">{analytics.retention.toFixed(1)}%</span>
            </div>
          </section>
          <section className="rounded-xl border bg-card p-5 lg:col-span-3">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Percent className="size-5 text-primary" />
                <h2 className="font-semibold">{d("revenueByCategory")}</h2>
              </div>
            </div>
            {analytics.categories.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">{t("noCategorySales")}</p>
            ) : (
              <DonutChart
                items={categoryItems}
                centerLabel={d("totalRevenueLabel")}
                centerValue={formatBDT(analytics.netSales)}
                ariaLabel={d("revenueByCategory")}
              />
            )}
          </section>
        </div>

        {/* Return & Delivery Analytics */}
        <section className="rounded-xl border bg-card p-5">
          <div className="mb-4 flex items-center gap-2">
            <Truck className="size-5 text-primary" />
            <h2 className="font-semibold">{t("returnDeliveryAnalytics")}</h2>
          </div>
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <MiniStat label={d("totalReturns")} value={String(analytics.returnTotal)} />
                <MiniStat label={d("approvedReturns")} value={String(analytics.returnApproved)} tone="green" />
                <MiniStat label={d("rejectedReturns")} value={String(analytics.returnRejected)} tone="red" />
                <MiniStat label={d("pendingReturns")} value={String(analytics.returnPending)} />
                <MiniStat label={d("totalRefund")} value={formatBDT(analytics.returnRefundAmount)} />
              </div>
            </div>
            <div>
              <div className="mb-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <MiniStat label={d("totalDeliveries")} value={String(analytics.deliveryTotal)} />
                <MiniStat label={d("successfulDeliveries")} value={String(analytics.deliverySuccess)} tone="green" />
                <MiniStat label={d("failedDeliveries")} value={String(analytics.deliveryFailed)} tone="red" />
                <MiniStat label={d("rto")} value={String(analytics.deliveryRto)} tone="red" />
              </div>
              <p className="mb-2 text-xs font-medium text-muted-foreground">{d("courierPerformance")}</p>
              {analytics.courierDelivery.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t("noSales")}</p>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{t("courier")}</TableHead>
                        <TableHead className="text-right">{t("courierTotal")}</TableHead>
                        <TableHead className="text-right">{t("courierDelivered")}</TableHead>
                        <TableHead className="text-right">{t("courierSuccessRate")}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {analytics.courierDelivery.map((c) => (
                        <TableRow key={c.partner}>
                          <TableCell className="font-medium">{c.partner}</TableCell>
                          <TableCell className="text-right">{c.total}</TableCell>
                          <TableCell className="text-right">{c.delivered}</TableCell>
                          <TableCell className="text-right font-semibold">{c.successRate.toFixed(1)}%</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Cancellation analysis (existing feature preserved) */}
        <section>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-semibold">{t("cancellationAnalysis")}</h2>
            </div>
            <span className="text-sm font-semibold">{t("cancelledCount", { count: analytics.orderStatus.cancelled })}</span>
          </div>
          <div className="grid gap-6 xl:grid-cols-2">
            <section className="rounded-xl border bg-card p-4">
              <h3 className="mb-2 font-semibold">{t("cancellationChart")}</h3>
              <CancelledOrdersChart points={analytics.series} />
            </section>
            <section className="rounded-xl border bg-card p-4">
              <h3 className="mb-2 font-semibold">{t("cancellationByReason")}</h3>
              {analytics.cancellations.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">{t("noCancellations")}</p>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{t("colOrder")}</TableHead>
                        <TableHead>{t("colDate")}</TableHead>
                        <TableHead>{t("colStatus")}</TableHead>
                        <TableHead>{t("cancelledBy")}</TableHead>
                        <TableHead>{t("reason")}</TableHead>
                        <TableHead>{t("how")}</TableHead>
                        <TableHead className="text-right">{t("colAmount")}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {analytics.cancellations.map((c) => (
                        <TableRow key={c.orderId}>
                          <TableCell className="font-medium">{c.orderNumber}</TableCell>
                          <TableCell>{formatDate(c.createdAt, dateLocale)}</TableCell>
                          <TableCell>{c.status}</TableCell>
                          <TableCell>{c.cancelledBy}</TableCell>
                          <TableCell className="max-w-40 truncate">{c.reason}</TableCell>
                          <TableCell>{c.paymentMethod ?? "—"}</TableCell>
                          <TableCell className="text-right">{formatBDT(c.amount)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </section>
          </div>
        </section>

        {/* Category breakdown (existing detail preserved) */}
        {analytics.categories.length > 0 && (
          <section className="rounded-xl border bg-card p-4">
            <h2 className="mb-3 font-semibold">{t("salesByCategory")}</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              {analytics.categories.map((category) => (
                <div key={category.name}>
                  <div className="mb-1 flex items-center justify-between gap-3 text-sm">
                    <span className="truncate font-medium">{category.name}</span>
                    <span className="shrink-0 text-muted-foreground">
                      {formatBDT(category.revenue)} • {category.share.toFixed(1)}%
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${Math.min(100, Math.max(0, category.share))}%` }}
                    />
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">{t("categorySold", { count: category.quantity })}</p>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </>
  );
}

function MetricCard({
  icon,
  iconBg,
  label,
  value,
  previous,
  change,
  spark,
}: {
  icon: React.ReactNode;
  iconBg: string;
  label: string;
  value: string;
  previous: string;
  change: number;
  spark: React.ReactNode;
}) {
  const positive = change >= 0;
  return (
    <div className="rounded-xl border bg-card p-4 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div className={`flex size-10 items-center justify-center rounded-lg ${iconBg}`}>{icon}</div>
        <span className="text-right text-xs text-muted-foreground">{label}</span>
      </div>
      <p className="mt-3 text-2xl font-bold tabular-nums">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{previous}</p>
      <div className="mt-2 flex items-center justify-between">
        <span className={`text-xs font-medium ${positive ? "text-success" : "text-danger"}`}>
          {positive ? "↑" : "↓"} {Math.abs(change).toFixed(1)}%
        </span>
        {spark}
      </div>
    </div>
  );
}

function MiniStat({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "green" | "red";
}) {
  const toneClass =
    tone === "green" ? "text-success-hover bg-success-soft" : tone === "red" ? "text-danger-hover bg-danger-soft" : "bg-muted/40";
  return (
    <div className={`rounded-lg p-3 ${toneClass}`}>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-lg font-bold tabular-nums">{value}</p>
    </div>
  );
}

function KpiCard({
  label,
  value,
  icon,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border bg-muted/30 p-3">
      <div className="mb-1 flex items-center justify-between text-muted-foreground">
        <span className="text-xs">{label}</span>
        {icon}
      </div>
      <p className="text-lg font-bold tabular-nums">{value}</p>
    </div>
  );
}
