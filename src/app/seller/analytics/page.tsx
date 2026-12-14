import Link from "next/link";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import {
  BarChart3,
  ShoppingBag,
  TrendingDown,
  TrendingUp,
  Users,
  Wallet,
  Package,
  Store,
  Repeat,
  Percent,
} from "lucide-react";
import { auth } from "@/auth";
import { resolveSellerProfile } from "@/lib/seller-context";
import { dateLocaleFor, formatBDT, formatDate } from "@/lib/format";
import {
  ANALYTICS_RANGES,
  getSellerAnalytics,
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
  searchParams: Promise<{ range?: string; from?: string; to?: string }>;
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
  const rangeLabel = isCustom
    ? `${formatDate(new Date(from + "T00:00:00"), dateLocale)} – ${formatDate(new Date(to + "T00:00:00"), dateLocale)}`
    : tRange(range as "today" | "7d" | "30d" | "90d" | "12w" | "12m" | "5y");
  const analytics = await getSellerAnalytics(profile.id, range, dateLocale, rangeLabel, from, to);

  const sparkValues = analytics.series.map((p) => p.sales);
  const revenueChange = pctChange(analytics.netSales, analytics.prevNetSales);
  const ordersChange = pctChange(analytics.totalOrders, analytics.prevOrders);
  const customersChange = analytics.customerGrowth;
  const aovChange = pctChange(analytics.averageOrderValue, analytics.prevAOV);

  const orderStatusItems = [
    { key: "pending", label: t("pending"), value: analytics.orderStatusBreakdown.pending, color: "#f59e0b" },
    { key: "processing", label: t("processing"), value: analytics.orderStatusBreakdown.processing, color: "#6366f1" },
    { key: "shipped", label: d("shipped"), value: analytics.orderStatusBreakdown.shipped, color: "#10b981" },
    { key: "delivered", label: t("delivered"), value: analytics.orderStatusBreakdown.delivered, color: "#8b5cf6" },
    { key: "cancelled", label: t("cancelledReturnedRefunded"), value: analytics.orderStatusBreakdown.cancelled, color: "#ef4444" },
    { key: "returned", label: d("returned"), value: analytics.orderStatusBreakdown.returned, color: "#f43f5e" },
  ].map((item) => ({
    label: `${item.label} (${item.value})`,
    value: item.value,
    color: item.color,
  }));

  const categoryItems = analytics.categories.slice(0, 6).map((c, i) => ({
    label: `${c.name} (${c.share.toFixed(0)}%)`,
    value: c.revenue,
    color: ["#f97316", "#3b82f6", "#10b981", "#8b5cf6", "#ec4899", "#14b8a6"][i % 6],
  }));

  const performanceMax = Math.max(...analytics.bestProducts.map((p) => p.revenue), 1);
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
    { key: "this", label: d("thisPeriod"), color: "#f97316" },
    { key: "prev", label: d("previousPeriod"), color: "#94a3b8" },
  ];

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
            <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <BarChart3 className="size-5" />
            </div>
            <div>
              <h1 className="text-2xl font-bold">{d("overviewTitle")}</h1>
              <p className="text-sm text-muted-foreground">{d("overviewSubtitle")}</p>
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

        {/* Top metric cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard
            icon={<Wallet className="size-5" />}
            iconBg="bg-orange-100 text-orange-600"
            label={d("totalRevenue")}
            value={formatBDT(analytics.netSales)}
            change={revenueChange}
            spark={<Sparkline values={sparkValues} color="#f97316" />}
          />
          <MetricCard
            icon={<ShoppingBag className="size-5" />}
            iconBg="bg-blue-100 text-blue-600"
            label={d("totalOrders")}
            value={String(analytics.totalOrders)}
            change={ordersChange}
            spark={<Sparkline values={analytics.series.map((p) => p.orders)} color="#3b82f6" />}
          />
          <MetricCard
            icon={<Users className="size-5" />}
            iconBg="bg-green-100 text-green-600"
            label={d("totalCustomers")}
            value={String(analytics.customers)}
            change={customersChange}
            spark={<Sparkline values={sparkValues.map((v) => v * 0.1)} color="#10b981" />}
          />
          <MetricCard
            icon={<Wallet className="size-5" />}
            iconBg="bg-purple-100 text-purple-600"
            label={d("averageOrderValue")}
            value={formatBDT(analytics.averageOrderValue)}
            change={aovChange}
            spark={<Sparkline values={sparkValues} color="#8b5cf6" />}
          />
        </div>

        {/* Sales Performance + Order Status */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="rounded-xl border bg-card p-5 lg:col-span-2">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <TrendingUp className="size-5 text-primary" />
                <h2 className="font-semibold">{d("salesPerformance")}</h2>
              </div>
              <span className="text-sm font-semibold">{formatBDT(analytics.netSales)}</span>
            </div>
            <MultiLineChart series={chartSeries} points={chartPoints} area ariaLabel={t("salesChartLabel")} />
          </div>
          <div className="rounded-xl border bg-card p-5">
            <div className="mb-3 flex items-center gap-2">
              <Package className="size-5 text-primary" />
              <h2 className="font-semibold">{d("orderStatus")}</h2>
            </div>
            <DonutChart
              items={orderStatusItems}
              centerLabel={d("totalOrders")}
              centerValue={String(analytics.totalOrders)}
              ariaLabel={d("orderStatus")}
            />
            <div className="mt-4 rounded-lg bg-green-50 p-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-green-700">
                  <TrendingUp className="size-4" /> {d("deliverySuccessRate")}
                </span>
                <span className="font-bold text-green-700">{analytics.conversionRate.toFixed(1)}%</span>
              </div>
            </div>
          </div>
        </div>

        {/* Top Selling Products + Revenue by Category */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-xl border bg-card p-5">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Package className="size-5 text-primary" />
                <h2 className="font-semibold">{d("topSellingProducts")}</h2>
              </div>
              <span className="text-sm text-primary">{d("viewAll")} →</span>
            </div>
            {analytics.bestProducts.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">{t("noSales")}</p>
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
                    {analytics.bestProducts.slice(0, 5).map((product, i) => (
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
                            <span className="max-w-40 truncate font-medium">{product.title}</span>
                          </div>
                        </TableCell>
                        <TableCell className="text-right">{product.quantity}</TableCell>
                        <TableCell className="text-right font-semibold">{formatBDT(product.revenue)}</TableCell>
                        <TableCell>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                            <div
                              className="h-full rounded-full bg-primary"
                              style={{ width: `${(product.revenue / performanceMax) * 100}%` }}
                            />
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </div>
          <div className="rounded-xl border bg-card p-5">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Store className="size-5 text-primary" />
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
          </div>
        </div>

        {/* Key Performance + Customer Analytics */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="rounded-xl border bg-card p-5 lg:col-span-2">
            <div className="mb-4 flex items-center gap-2">
              <BarChart3 className="size-5 text-primary" />
              <h2 className="font-semibold">{d("keyPerformance")}</h2>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <KpiCard label={t("conversionRate")} value={`${analytics.conversionRate.toFixed(1)}%`} icon={<Percent className="size-4" />} />
              <KpiCard label={d("averageOrderValue")} value={formatBDT(analytics.averageOrderValue)} icon={<Wallet className="size-4" />} />
              <KpiCard label={d("returnRate")} value={`${returnRate.toFixed(1)}%`} icon={<Repeat className="size-4" />} />
              <KpiCard label={d("cancellationRate")} value={`${cancellationRate.toFixed(1)}%`} icon={<TrendingDown className="size-4" />} />
            </div>
          </div>
          <div className="rounded-xl border bg-card p-5">
            <div className="mb-4 flex items-center gap-2">
              <Users className="size-5 text-primary" />
              <h2 className="font-semibold">{d("customerAnalytics")}</h2>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg bg-green-50 p-3">
                <p className="text-xs text-green-700">{d("newCustomers")}</p>
                <p className="text-xl font-bold">{analytics.newCustomers}</p>
                <p className="text-xs text-green-600">↑ {analytics.customerGrowth.toFixed(1)}%</p>
              </div>
              <div className="rounded-lg bg-purple-50 p-3">
                <p className="text-xs text-purple-700">{d("returningCustomers")}</p>
                <p className="text-xl font-bold">{analytics.returningCustomers}</p>
                <p className="text-xs text-purple-600">{d("customerRetention")} {analytics.retention.toFixed(1)}%</p>
              </div>
            </div>
            <div className="mt-3 rounded-lg bg-muted/40 p-3 text-xs text-muted-foreground">
              {d("customerGrowth")}: <span className="font-semibold text-foreground">{analytics.customerGrowth.toFixed(1)}%</span>
            </div>
          </div>
        </div>

        {/* Revenue Analytics + Seller Analytics */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-xl border bg-card p-5">
            <div className="mb-4 flex items-center gap-2">
              <Wallet className="size-5 text-primary" />
              <h2 className="font-semibold">{d("revenueAnalytics")}</h2>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <MiniStat label={d("grossRevenue")} value={formatBDT(analytics.grossRevenue)} />
              <MiniStat label={d("netRevenue")} value={formatBDT(analytics.netRevenue)} />
              <MiniStat label={d("platformCommission")} value={formatBDT(analytics.platformCommission)} />
              <MiniStat label={d("sellerEarnings")} value={formatBDT(analytics.sellerEarnings)} />
              <MiniStat label={d("refundAmount")} value={formatBDT(analytics.refundAmount)} />
              <MiniStat label={d("deliveryCharges")} value={formatBDT(analytics.deliveryCharges)} />
            </div>
          </div>
          <div className="rounded-xl border bg-card p-5">
            <div className="mb-4 flex items-center gap-2">
              <Store className="size-5 text-primary" />
              <h2 className="font-semibold">{d("sellerAnalytics")}</h2>
            </div>
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-lg bg-muted/40 p-3">
                <p className="text-xs text-muted-foreground">{d("totalSellers")}</p>
                <p className="text-lg font-bold">{analytics.totalSellers}</p>
              </div>
              <div className="rounded-lg bg-muted/40 p-3">
                <p className="text-xs text-muted-foreground">{d("activeSellers")}</p>
                <p className="text-lg font-bold">{analytics.activeSellers}</p>
              </div>
              <div className="rounded-lg bg-muted/40 p-3">
                <p className="text-xs text-muted-foreground">{d("pendingApprovals")}</p>
                <p className="text-lg font-bold">{analytics.pendingApprovals}</p>
              </div>
            </div>
            <div className="mt-3 rounded-lg border p-3">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">{d("topSeller")}</span>
                <span className="font-semibold">{analytics.topShopName || "—"}</span>
              </div>
              <div className="mt-2 flex items-center justify-between text-sm">
                <span className="text-muted-foreground">{d("sellerWiseRevenue")}</span>
                <span className="font-semibold">{formatBDT(analytics.netRevenue)}</span>
              </div>
              <div className="mt-2 flex items-center justify-between text-sm">
                <span className="text-muted-foreground">{d("sellerPerformance")}</span>
                <span className="font-semibold">{analytics.conversionRate.toFixed(1)}%</span>
              </div>
            </div>
          </div>
        </div>

        {/* Delivery Analytics + Refund & Return Analytics */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-xl border bg-card p-5">
            <div className="mb-4 flex items-center gap-2">
              <Package className="size-5 text-primary" />
              <h2 className="font-semibold">{d("deliveryAnalytics")}</h2>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <MiniStat label={d("totalDeliveries")} value={String(analytics.deliveryTotal)} />
              <MiniStat label={d("successfulDeliveries")} value={String(analytics.deliverySuccess)} tone="green" />
              <MiniStat label={d("failedDeliveries")} value={String(analytics.deliveryFailed)} tone="red" />
              <MiniStat label={d("rto")} value={String(analytics.deliveryRto)} tone="red" />
            </div>
            <div className="mt-3 flex items-center justify-between rounded-lg bg-green-50 p-3 text-sm">
              <span className="text-green-700">{d("deliverySuccessRate")}</span>
              <span className="font-bold text-green-700">{analytics.deliverySuccessRate.toFixed(1)}%</span>
            </div>
            {analytics.courierPerformance.length > 0 && (
              <div className="mt-3">
                <p className="mb-2 text-xs font-medium text-muted-foreground">{d("courierPerformance")}</p>
                <ul className="space-y-1.5">
                  {analytics.courierPerformance.map((c) => (
                    <li key={c.partner} className="flex items-center justify-between text-sm">
                      <span>{c.partner}</span>
                      <span className="font-semibold">{c.count}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
          <div className="rounded-xl border bg-card p-5">
            <div className="mb-4 flex items-center gap-2">
              <Repeat className="size-5 text-primary" />
              <h2 className="font-semibold">{d("refundReturnAnalytics")}</h2>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <MiniStat label={d("totalReturns")} value={String(analytics.returnTotal)} />
              <MiniStat label={d("totalRefund")} value={formatBDT(analytics.returnRefundAmount)} />
              <MiniStat label={d("approvedReturns")} value={String(analytics.returnApproved)} tone="green" />
              <MiniStat label={d("rejectedReturns")} value={String(analytics.returnRejected)} tone="red" />
            </div>
            <div className="mt-3 rounded-lg bg-amber-50 p-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-amber-700">{d("pendingReturns")}</span>
                <span className="font-bold text-amber-700">{analytics.returnPending}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Cancellation analysis (existing feature preserved) */}
        <section>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-semibold">{t("cancellationAnalysis")}</h2>
              <p className="text-xs text-muted-foreground">{t("cancellationNote")}</p>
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
                    <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, Math.max(0, category.share))}%` }} />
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
  change,
  spark,
}: {
  icon: React.ReactNode;
  iconBg: string;
  label: string;
  value: string;
  change: number;
  spark: React.ReactNode;
}) {
  const positive = change >= 0;
  return (
    <div className="rounded-xl border bg-card p-4 shadow-sm">
      <div className="flex items-start justify-between">
        <div className={`flex size-10 items-center justify-center rounded-lg ${iconBg}`}>{icon}</div>
        <span className="text-xs text-muted-foreground">{label}</span>
      </div>
      <p className="mt-3 text-2xl font-bold">{value}</p>
      <div className="mt-2 flex items-center justify-between">
        <span className={`text-xs font-medium ${positive ? "text-green-600" : "text-red-600"}`}>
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
    tone === "green" ? "text-green-700 bg-green-50" : tone === "red" ? "text-red-700 bg-red-50" : "bg-muted/40";
  return (
    <div className={`rounded-lg p-3 ${toneClass}`}>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-lg font-bold">{value}</p>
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
      <p className="text-lg font-bold">{value}</p>
    </div>
  );
}
