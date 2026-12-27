import { Suspense } from "react";
import { getReportsData, type ReportsData } from "@/lib/reports";
import { requireAdminOrStaff } from "@/lib/permissions";
import { formatBDT } from "@/lib/format";
import { ORDER_STATUS_LABELS } from "@/lib/order-status";
import { ReportsControls } from "@/components/admin/reports-controls";
import { DonutChart, MultiLineChart } from "@/components/seller/report-charts";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import {
  BarChart3,
  ShoppingBag,
  Users,
  Wallet,
  TrendingUp,
  TrendingDown,
  Package,
  Store,
  Truck,
  RotateCcw,
} from "lucide-react";

export const dynamic = "force-dynamic";

export const metadata = { title: "অ্যানালিটিক্স ওভারভিউ" };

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
    <svg width={w} height={h} className="opacity-80">
      <polyline
        points={points}
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const STATUS_COLORS: Record<string, string> = {
  PENDING: "#f59e0b",
  PROCESSING: "#2F80ED",
  SHIPPED: "#16A34A",
  DELIVERED: "#6B7280",
  CANCELLED: "#ef4444",
  RETURNED: "#EF4444",
};

const STATUS_ORDER = ["PENDING", "PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED", "RETURNED"];

export default async function AdminReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string; from?: string; to?: string }>;
}) {
  await requireAdminOrStaff("reports");
  const sp = await searchParams;
  const range = sp.range ?? "30";
  const now = new Date();
  let from: Date;
  let to: Date = now;
  if (range === "custom" && sp.from && sp.to) {
    from = new Date(sp.from);
    to = new Date(sp.to);
    to.setHours(23, 59, 59, 999);
  } else {
    const days = range === "7" ? 7 : range === "90" ? 90 : range === "365" ? 365 : 30;
    from = new Date(now);
    from.setDate(from.getDate() - days);
  }
  const r: ReportsData = await getReportsData({ from, to });

  const revenueChange = pctChange(r.totalSales, r.prevTotalSales);
  const ordersChange = pctChange(r.totalOrders, r.prevTotalOrders);
  const customersChange = r.newCustomers > 0 ? 100 : 0;
  const aovChange = pctChange(r.averageOrderValue, r.prevTotalSales / (r.prevTotalOrders || 1));

  const sparkValues = r.salesTrend.map((p) => p.values[0] ?? 0);

  const statusItems = STATUS_ORDER.map((s) => ({
    label: ORDER_STATUS_LABELS[s as keyof typeof ORDER_STATUS_LABELS] ?? s,
    value: r.statusBreakdown.find((x) => x.status === s)?.count ?? 0,
    color: STATUS_COLORS[s],
  }));

  const categoryItems = r.categoryRevenue.map((c, i) => ({
    label: c.label,
    value: c.value,
    color: ["#F59E0B", "#2F80ED", "#16A34A", "#6B7280", "#6B7280", "#16A34A"][i % 6],
  }));

  const exportData = {
    totalOrders: r.totalOrders,
    totalSales: r.totalSales,
    deliveredRevenue: r.deliveredRevenue,
    refundTotal: r.refundTotal,
    userCount: r.userCount,
    sellerCount: r.sellerCount,
    productCount: r.productCount,
    topProducts: r.topProducts.map((p) => ({ title: p.title, quantity: p.quantity, revenue: p.revenue })),
    statusBreakdown: r.statusBreakdown,
    categoryRevenue: r.categoryRevenue,
  };

  return (
    <div className="space-y-6 print:space-y-4">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <BarChart3 className="size-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">Analytics Overview</h1>
            <p className="text-sm text-muted-foreground">Here&apos;s what&apos;s happening with your store today</p>
          </div>
        </div>
        <Suspense fallback={null}>
          <ReportsControls data={exportData} />
        </Suspense>
      </div>

      {/* Top metric cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          icon={<ShoppingBag className="size-5" />}
          iconBg="bg-primary text-warning-hover"
          label="Total Revenue"
          value={formatBDT(r.totalSales)}
          change={revenueChange}
          spark={<Sparkline values={sparkValues} color="#F59E0B" />}
        />
        <MetricCard
          icon={<ShoppingBag className="size-5" />}
          iconBg="bg-info-soft text-info"
          label="Total Orders"
          value={r.totalOrders.toLocaleString()}
          change={ordersChange}
          spark={<Sparkline values={r.salesTrend.map((p) => p.values[0] ? 1 : 0).map((_, i) => r.salesTrend[i].values[0] > 0 ? r.salesTrend[i].values[0] : 0)} color="#2F80ED" />}
        />
        <MetricCard
          icon={<Users className="size-5" />}
          iconBg="bg-success-soft text-success"
          label="Total Customers"
          value={r.userCount.toLocaleString()}
          change={customersChange}
          spark={<Sparkline values={sparkValues.map((v) => v * 0.1)} color="#16A34A" />}
        />
        <MetricCard
          icon={<Wallet className="size-5" />}
          iconBg="bg-secondary-soft text-secondary"
          label="Average Order Value"
          value={formatBDT(r.averageOrderValue)}
          change={aovChange}
          spark={<Sparkline values={sparkValues} color="#6B7280" />}
        />
      </div>

      {/* Sales Performance + Order Status */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-xl border bg-card p-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <TrendingUp className="size-5 text-primary" />
              <h2 className="font-semibold">Sales Performance</h2>
            </div>
            <div className="flex gap-1 text-xs">
              <span className="inline-flex items-center gap-1">
                <span className="size-2 rounded-full bg-primary" /> This Period
              </span>
              <span className="inline-flex items-center gap-1 ml-3">
                <span className="size-2 rounded-full bg-muted-foreground" /> Previous
              </span>
            </div>
          </div>
          <MultiLineChartWrapper points={r.salesTrend} />
        </div>
        <div className="rounded-xl border bg-card p-5">
          <div className="mb-4 flex items-center gap-2">
            <Package className="size-5 text-primary" />
            <h2 className="font-semibold">Order Status</h2>
          </div>
          <DonutChart
            items={statusItems}
            centerLabel="Total Orders"
            centerValue={r.totalOrders.toLocaleString()}
            ariaLabel="Order status"
          />
          <div className="mt-4 rounded-lg bg-success-soft p-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-success-hover">
                <TrendingUp className="size-4" /> Delivery Success Rate
              </span>
              <span className="font-bold text-success-hover">
                {r.deliverySuccessRate.toFixed(1)}%
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Top Selling Products + Revenue by Category */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-xl border bg-card p-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Package className="size-5 text-primary" />
              <h2 className="font-semibold">Top Selling Products</h2>
            </div>
            <span className="text-sm text-info">View All →</span>
          </div>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10">#</TableHead>
                  <TableHead>Product</TableHead>
                  <TableHead className="text-right">Sold</TableHead>
                  <TableHead className="text-right">Revenue</TableHead>
                  <TableHead className="w-24">Performance</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {r.topProducts.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={5} className="py-8 text-center text-muted-foreground">
                      কোনো ডেটা নেই
                    </TableCell>
                  </TableRow>
                )}
                {r.topProducts.map((p, i) => {
                  const maxRev = Math.max(...r.topProducts.map((x) => x.revenue), 1);
                  const pct = (p.revenue / maxRev) * 100;
                  return (
                    <TableRow key={p.productId}>
                      <TableCell>{i + 1}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          {p.image ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={p.image} alt="" className="size-8 rounded object-cover" />
                          ) : (
                            <div className="size-8 rounded bg-muted" />
                          )}
                          <span className="font-medium">{p.title}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-right">{p.quantity.toLocaleString()}</TableCell>
                      <TableCell className="text-right font-semibold">{formatBDT(p.revenue)}</TableCell>
                      <TableCell>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                          <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </div>
        <div className="rounded-xl border bg-card p-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BarChart3 className="size-5 text-primary" />
              <h2 className="font-semibold">Revenue by Category</h2>
            </div>
            <span className="text-sm text-info">View All →</span>
          </div>
          <DonutChart
            items={categoryItems}
            centerLabel="Total Revenue"
            centerValue={formatBDT(r.totalSales)}
            ariaLabel="Revenue by category"
          />
        </div>
      </div>

      {/* Key Performance + Customer Analytics */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-xl border bg-card p-5">
          <div className="mb-4 flex items-center gap-2">
            <TrendingUp className="size-5 text-primary" />
            <h2 className="font-semibold">Key Performance</h2>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <KpiCard label="Conversion Rate" value={`${r.conversionRate.toFixed(1)}%`} change={0} icon={<TrendingUp className="size-4" />} />
            <KpiCard label="Avg. Order Value" value={formatBDT(r.averageOrderValue)} change={aovChange} icon={<ShoppingBag className="size-4" />} />
            <KpiCard label="Return Rate" value={`${r.returnRate.toFixed(1)}%`} change={-r.returnRate} icon={<RotateCcw className="size-4" />} negative />
            <KpiCard label="Cancellation Rate" value={`${r.cancellationRate.toFixed(1)}%`} change={-r.cancellationRate} icon={<TrendingDown className="size-4" />} negative />
          </div>
        </div>
        <div className="rounded-xl border bg-card p-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="size-5 text-primary" />
              <h2 className="font-semibold">Customer Analytics</h2>
            </div>
            <span className="text-sm text-info">View All →</span>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg bg-success-soft p-3">
              <div className="mb-1 flex items-center gap-2 text-success-hover">
                <Users className="size-4" />
                <span className="text-xs">New Customers</span>
              </div>
              <p className="text-xl font-bold">{r.newCustomers.toLocaleString()}</p>
              <p className="text-xs text-success">↑ {r.customerGrowth.toFixed(1)}%</p>
            </div>
            <div className="rounded-lg bg-secondary-soft p-3">
              <div className="mb-1 flex items-center gap-2 text-secondary-hover">
                <RotateCcw className="size-4" />
                <span className="text-xs">Returning</span>
              </div>
              <p className="text-xl font-bold">{r.returningCustomers.toLocaleString()}</p>
              <p className="text-xs text-secondary">Retention {r.customerRetention.toFixed(1)}%</p>
            </div>
          </div>
        </div>
      </div>

      {/* Extra marketplace analytics */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-xl border bg-card p-5">
          <div className="mb-4 flex items-center gap-2">
            <Store className="size-5 text-primary" />
            <h2 className="font-semibold">Seller Analytics</h2>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-center">
            <div>
              <p className="text-xs text-muted-foreground">মোট Seller</p>
              <p className="text-lg font-bold">{r.sellerCount}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Active</p>
              <p className="text-lg font-bold">{r.activeSellers}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Pending</p>
              <p className="text-lg font-bold">{r.pendingSellers}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Top Revenue</p>
              <p className="text-sm font-bold">{formatBDT(r.topSellers[0]?.amount ?? 0)}</p>
            </div>
          </div>
          <div className="mt-3 overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Shop</TableHead>
                  <TableHead className="text-right">Revenue</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {r.topSellers.slice(0, 5).map((s) => (
                  <TableRow key={s.sellerId ?? "platform"}>
                    <TableCell className="text-sm">{s.shop}</TableCell>
                    <TableCell className="text-right font-semibold">{formatBDT(s.amount)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
        <div className="rounded-xl border bg-card p-5">
          <div className="mb-4 flex items-center gap-2">
            <Truck className="size-5 text-primary" />
            <h2 className="font-semibold">Refund &amp; Return Analytics</h2>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg bg-muted/40 p-3">
              <p className="text-xs text-muted-foreground">মোট Refund</p>
              <p className="text-lg font-bold">{formatBDT(r.refundTotal)}</p>
            </div>
            <div className="rounded-lg bg-muted/40 p-3">
              <p className="text-xs text-muted-foreground">Pending Return</p>
              <p className="text-lg font-bold">{r.pendingReturnCount}</p>
            </div>
            <div className="rounded-lg bg-muted/40 p-3">
              <p className="text-xs text-muted-foreground">Delivered Revenue</p>
              <p className="text-lg font-bold">{formatBDT(r.deliveredRevenue)}</p>
            </div>
            <div className="rounded-lg bg-muted/40 p-3">
              <p className="text-xs text-muted-foreground">মোট Products</p>
              <p className="text-lg font-bold">{r.productCount}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Delivery Analytics + Revenue Analytics */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-xl border bg-card p-5">
          <div className="mb-4 flex items-center gap-2">
            <Truck className="size-5 text-primary" />
            <h2 className="font-semibold">Delivery Analytics</h2>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="rounded-lg bg-muted/40 p-3">
              <p className="text-xs text-muted-foreground">মোট ডেলিভারি</p>
              <p className="text-lg font-bold">{r.deliveryTotal}</p>
            </div>
            <div className="rounded-lg bg-success-soft p-3">
              <p className="text-xs text-success-hover">সফল</p>
              <p className="text-lg font-bold text-success-hover">{r.deliverySuccess}</p>
            </div>
            <div className="rounded-lg bg-danger-soft p-3">
              <p className="text-xs text-danger-hover">ব্যর্থ/RTO</p>
              <p className="text-lg font-bold text-danger-hover">{r.deliveryFailed}</p>
            </div>
            <div className="rounded-lg bg-muted/40 p-3">
              <p className="text-xs text-muted-foreground">সাফল্যের হার</p>
              <p className="text-lg font-bold">{r.deliverySuccessRate2.toFixed(1)}%</p>
            </div>
          </div>
          {r.courierPerformance.length > 0 && (
            <div className="mt-4">
              <p className="mb-2 text-xs font-medium text-muted-foreground">Courier Performance</p>
              <ul className="space-y-2">
                {r.courierPerformance.map((c) => (
                  <li key={c.partner} className="flex items-center justify-between text-sm">
                    <span>{c.partner}</span>
                    <Badge variant="secondary">{c.count}</Badge>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
        <div className="rounded-xl border bg-card p-5">
          <div className="mb-4 flex items-center gap-2">
            <Wallet className="size-5 text-primary" />
            <h2 className="font-semibold">Revenue Analytics</h2>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg bg-muted/40 p-3">
              <p className="text-xs text-muted-foreground">Gross Revenue</p>
              <p className="text-lg font-bold">{formatBDT(r.grossRevenue)}</p>
            </div>
            <div className="rounded-lg bg-muted/40 p-3">
              <p className="text-xs text-muted-foreground">Net Revenue</p>
              <p className="text-lg font-bold">{formatBDT(r.netRevenue)}</p>
            </div>
            <div className="rounded-lg bg-muted/40 p-3">
              <p className="text-xs text-muted-foreground">Platform Commission</p>
              <p className="text-lg font-bold">{formatBDT(r.platformCommission)}</p>
            </div>
            <div className="rounded-lg bg-muted/40 p-3">
              <p className="text-xs text-muted-foreground">Seller Earnings</p>
              <p className="text-lg font-bold">{formatBDT(r.sellerEarnings)}</p>
            </div>
            <div className="rounded-lg bg-muted/40 p-3">
              <p className="text-xs text-muted-foreground">Refund Amount</p>
              <p className="text-lg font-bold">{formatBDT(r.refundTotal)}</p>
            </div>
            <div className="rounded-lg bg-muted/40 p-3">
              <p className="text-xs text-muted-foreground">Delivery Charges</p>
              <p className="text-lg font-bold">{formatBDT(r.deliveryCharges)}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Payment breakdown */}
      <div className="rounded-xl border bg-card p-5">
        <h2 className="mb-3 font-semibold">পেমেন্ট পদ্ধতি</h2>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>পদ্ধতি</TableHead>
                <TableHead>অর্ডার</TableHead>
                <TableHead>পরিমাণ</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {r.paymentBreakdown.length === 0 && (
                <TableRow>
                  <TableCell colSpan={3} className="py-8 text-center text-muted-foreground">
                    কোনো ডেটা নেই
                  </TableCell>
                </TableRow>
              )}
              {r.paymentBreakdown.map((p) => (
                <TableRow key={p.method}>
                  <TableCell>{p.method}</TableCell>
                  <TableCell>{p.count}</TableCell>
                  <TableCell className="font-semibold">{formatBDT(p.amount)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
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
        <span className={`text-xs font-medium ${positive ? "text-success" : "text-danger"}`}>
          {positive ? "↑" : "↓"} {Math.abs(change).toFixed(1)}% vs last period
        </span>
        {spark}
      </div>
    </div>
  );
}

function KpiCard({
  label,
  value,
  change,
  icon,
  negative,
}: {
  label: string;
  value: string;
  change: number;
  icon: React.ReactNode;
  negative?: boolean;
}) {
  const positive = negative ? change <= 0 : change >= 0;
  return (
    <div className="rounded-lg border bg-muted/30 p-3">
      <div className="mb-1 flex items-center justify-between text-muted-foreground">
        <span className="text-xs">{label}</span>
        {icon}
      </div>
      <p className="text-lg font-bold">{value}</p>
      <p className={`text-xs font-medium ${positive ? "text-success" : "text-danger"}`}>
        {change >= 0 ? "↑" : "↓"} {Math.abs(change).toFixed(1)}%
      </p>
    </div>
  );
}

function MultiLineChartWrapper({ points }: { points: ReportsData["salesTrend"] }) {
  const series = [
    { key: "this", label: "This Period", color: "#F59E0B" },
    { key: "prev", label: "Previous Period", color: "#9CA3AF" },
  ];
  const chartPoints = points.map((p) => ({
    label: p.label,
    values: [p.values[0] ?? 0, p.values[1] ?? 0],
  }));
  return <MultiLineChart series={series} points={chartPoints} area ariaLabel="Sales performance" />;
}
