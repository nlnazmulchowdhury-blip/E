import Link from "next/link";
import { redirect } from "next/navigation";
import type { LucideIcon } from "lucide-react";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Boxes,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  HandCoins,
  Package,
  Percent,
  Receipt,
  RotateCcw,
  ShoppingBag,
  TrendingUp,
  Truck,
  Wallet,
} from "lucide-react";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { formatBDT } from "@/lib/format";
import {
  REPORT_PERIODS,
  REPORT_TYPES,
  getSellerReports,
  parseReportPage,
  parseReportPeriod,
  parseReportType,
  reportChange,
  type ReportPeriod,
  type ReportType,
  type StockRow,
} from "@/lib/seller-reports";
import {
  CHART_COLORS,
  CHART_PALETTE,
  DonutChart,
  GroupedBarChart,
  HorizontalBars,
  MultiLineChart,
  compactMoney,
} from "@/components/seller/report-charts";
import { ReportsExport, type ExportTable } from "@/components/seller/reports-export";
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
export const metadata = { title: "Reports" };

const TONES = {
  primary: "bg-primary/10 text-primary",
  emerald: "bg-emerald-500/10 text-emerald-600",
  sky: "bg-sky-500/10 text-sky-600",
  amber: "bg-amber-500/10 text-amber-600",
  rose: "bg-rose-500/10 text-rose-600",
  violet: "bg-violet-500/10 text-violet-600",
};

const STOCK_BADGES: Record<StockRow["status"], { label: string; className: string }> = {
  CRITICAL: { label: "Critical", className: "bg-rose-500/10 text-rose-600" },
  LOW: { label: "Low Stock", className: "bg-amber-500/10 text-amber-700" },
  MEDIUM: { label: "Medium", className: "bg-sky-500/10 text-sky-600" },
  GOOD: { label: "Good", className: "bg-emerald-500/10 text-emerald-600" },
};

const REFUND_STATUS_LABELS: Record<string, string> = {
  REQUESTED: "অপেক্ষমাণ",
  APPROVED: "অনুমোদিত",
  REJECTED: "বাতিল",
  REFUNDED: "রিফান্ডেড",
};

function StatCard({
  label,
  value,
  note,
  change,
  tone,
  icon: Icon,
}: {
  label: string;
  value: string;
  note: string;
  change?: number | null;
  tone: keyof typeof TONES;
  icon: LucideIcon;
}) {
  return (
    <div className="rounded-2xl border bg-card p-4">
      <div className="flex items-start gap-3">
        <span
          className={cn(
            "flex size-10 shrink-0 items-center justify-center rounded-xl",
            TONES[tone]
          )}
        >
          <Icon className="size-5" />
        </span>
        <div className="min-w-0">
          {change !== undefined && change !== null ? (
            <p
              className={cn(
                "flex items-center gap-1 text-[11px] font-semibold",
                change >= 0 ? "text-emerald-600" : "text-rose-600"
              )}
            >
              {change >= 0 ? (
                <ArrowUpRight className="size-3" />
              ) : (
                <ArrowDownRight className="size-3" />
              )}
              {Math.abs(change).toFixed(1)}%
              <span className="font-normal text-muted-foreground">{note}</span>
            </p>
          ) : (
            <p className="truncate text-[11px] text-muted-foreground">{note}</p>
          )}
          <p className="mt-0.5 truncate text-xl font-bold sm:text-2xl" title={value}>
            {value}
          </p>
          <p className="text-xs text-muted-foreground">{label}</p>
        </div>
      </div>
    </div>
  );
}

function Panel({
  title,
  subtitle,
  action,
  children,
  className,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("rounded-2xl border bg-card p-4 sm:p-5", className)}>
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-semibold">{title}</h2>
          {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function ReportTable({
  headers,
  rows,
  align,
  empty,
}: {
  headers: string[];
  rows: React.ReactNode[][];
  align?: ("left" | "right")[];
  empty: string;
}) {
  if (rows.length === 0) {
    return <p className="py-8 text-center text-sm text-muted-foreground">{empty}</p>;
  }

  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            {headers.map((header, index) => (
              <TableHead
                key={header}
                className={align?.[index] === "right" ? "text-right" : undefined}
              >
                {header}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row, rowIndex) => (
            <TableRow key={rowIndex}>
              {row.map((cell, cellIndex) => (
                <TableCell
                  key={cellIndex}
                  className={align?.[cellIndex] === "right" ? "text-right" : undefined}
                >
                  {cell}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function StatusPill({ label, className }: { label: string; className: string }) {
  return (
    <span
      className={cn(
        "inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium",
        className
      )}
    >
      {label}
    </span>
  );
}

export default async function SellerReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ report?: string; period?: string; page?: string }>;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const profile = await prisma.sellerProfile.findUnique({
    where: { userId: session.user.id },
    include: { shop: true },
  });
  if (!profile || profile.status !== "APPROVED" || !profile.shop) {
    redirect("/access-denied");
  }

  const sp = (await searchParams) ?? {};
  const report = parseReportType(sp.report);
  const period = parseReportPeriod(sp.period);
  const page = parseReportPage(sp.page);
  const data = await getSellerReports(profile.id, report, period, page);
  const totals = data.totals;
  const reportLabel = REPORT_TYPES.find((item) => item.value === report)!.label;

  const buildHref = (patch: { report?: ReportType; period?: ReportPeriod; page?: number }) => {
    const next = { report, period, page, ...patch };
    const params = new URLSearchParams();
    params.set("report", next.report);
    if (next.period !== "month") params.set("period", next.period);
    if (next.page !== 0) params.set("page", String(next.page));
    return `/seller/reports?${params.toString()}`;
  };

  const salesChange = reportChange(totals.sales, data.previous.sales);
  const ordersChange = reportChange(totals.orders, data.previous.orders);

  const pointsFor = (
    keys: ("sales" | "purchases" | "profit" | "refunds" | "commission" | "orders" | "delivered")[]
  ) => data.series.map((point) => ({ label: point.label, values: keys.map((key) => point[key]) }));

  const kpis: {
    label: string;
    value: string;
    note: string;
    change?: number | null;
    tone: keyof typeof TONES;
    icon: LucideIcon;
  }[] =
    report === "orders"
      ? [
          {
            label: "Total Order",
            value: String(totals.orders),
            note: data.changeNote,
            change: ordersChange,
            tone: "primary",
            icon: ShoppingBag,
          },
          {
            label: "Delivered Order",
            value: String(totals.deliveredOrders),
            note: `${totals.conversionRate.toFixed(1)}% কনভার্সন`,
            tone: "emerald",
            icon: Truck,
          },
          {
            label: "In Progress",
            value: String(totals.pendingOrders),
            note: "প্রসেসিং ও শিপমেন্টে",
            tone: "amber",
            icon: ClipboardList,
          },
          {
            label: "Cancelled / Returned",
            value: String(totals.cancelledOrders),
            note: "বাতিল ও ফেরত",
            tone: "rose",
            icon: RotateCcw,
          },
        ]
      : report === "products"
        ? [
            {
              label: "Total Products",
              value: String(totals.productCount),
              note: `${totals.stockUnits} পিস স্টকে`,
              tone: "primary",
              icon: Package,
            },
            {
              label: "Units Sold",
              value: String(totals.unitsSold),
              note: data.changeNote,
              tone: "emerald",
              icon: Boxes,
            },
            {
              label: "Product Revenue",
              value: formatBDT(totals.sales),
              note: data.changeNote,
              change: salesChange,
              tone: "sky",
              icon: TrendingUp,
            },
            {
              label: "Stock Value",
              value: formatBDT(totals.stockValue),
              note: "বর্তমান স্টকের মূল্য",
              tone: "violet",
              icon: Wallet,
            },
          ]
        : report === "profit-loss"
          ? [
              {
                label: "Revenue",
                value: formatBDT(totals.sales),
                note: data.changeNote,
                change: salesChange,
                tone: "primary",
                icon: TrendingUp,
              },
              {
                label: "Cost of Goods",
                value: formatBDT(totals.purchases),
                note: "পণ্যের ক্রয়মূল্য",
                tone: "amber",
                icon: Receipt,
              },
              {
                label: "Gross Profit",
                value: formatBDT(totals.profit),
                note: "সব খরচ বাদে",
                tone: totals.profit >= 0 ? "emerald" : "rose",
                icon: Wallet,
              },
              {
                label: "Profit Margin",
                value: `${totals.profitMargin.toFixed(1)}%`,
                note: "রেভিনিউর অনুপাতে",
                tone: "sky",
                icon: Percent,
              },
            ]
          : report === "commission"
            ? [
                {
                  label: "Total Commission",
                  value: formatBDT(totals.commission),
                  note: "প্ল্যাটফর্ম কমিশন",
                  tone: "primary",
                  icon: HandCoins,
                },
                {
                  label: "Paid Commission",
                  value: formatBDT(totals.paidCommission),
                  note: "পরিশোধিত",
                  tone: "emerald",
                  icon: Wallet,
                },
                {
                  label: "Pending Commission",
                  value: formatBDT(totals.pendingCommission),
                  note: "পরিশোধ বাকি",
                  tone: "amber",
                  icon: ClipboardList,
                },
                {
                  label: "Commission Rate",
                  value: `${totals.commissionRate.toFixed(1)}%`,
                  note: "বিক্রির অনুপাতে",
                  tone: "sky",
                  icon: Percent,
                },
              ]
            : report === "inventory"
              ? [
                  {
                    label: "Stock Value",
                    value: formatBDT(totals.stockValue),
                    note: `${totals.stockUnits} পিস`,
                    tone: "primary",
                    icon: Boxes,
                  },
                  {
                    label: "Total Products",
                    value: String(totals.productCount),
                    note: `${totals.stockUnits} পিস স্টকে`,
                    tone: "sky",
                    icon: Package,
                  },
                  {
                    label: "Low Stock",
                    value: String(totals.lowStockCount),
                    note: "৫ পিস বা কম",
                    tone: "amber",
                    icon: AlertTriangle,
                  },
                  {
                    label: "Out of Stock",
                    value: String(totals.outOfStockCount),
                    note: "স্টক শেষ",
                    tone: "rose",
                    icon: AlertTriangle,
                  },
                ]
              : report === "refunds"
                ? [
                    {
                      label: "Refund Requests",
                      value: String(totals.refunds),
                      note: data.changeNote,
                      tone: "primary",
                      icon: RotateCcw,
                    },
                    {
                      label: "Refund Amount",
                      value: formatBDT(totals.refundAmount),
                      note: "অনুমোদিত রিফান্ড",
                      tone: "rose",
                      icon: Wallet,
                    },
                    {
                      label: "Refund Rate",
                      value: `${totals.refundRate.toFixed(1)}%`,
                      note: "বিক্রির অনুপাতে",
                      tone: "amber",
                      icon: Percent,
                    },
                    {
                      label: "Pending Requests",
                      value: String(totals.pendingRefunds),
                      note: "অনুমোদন অপেক্ষায়",
                      tone: "sky",
                      icon: ClipboardList,
                    },
                  ]
                : [
                    {
                      label: "Total Sale",
                      value: formatBDT(totals.sales),
                      note: data.changeNote,
                      change: salesChange,
                      tone: "primary",
                      icon: TrendingUp,
                    },
                    {
                      label: "Total Earnings",
                      value: formatBDT(totals.netEarnings),
                      note: "কমিশন ও রিফান্ড বাদে",
                      tone: "emerald",
                      icon: Wallet,
                    },
                    {
                      label: "Total Order",
                      value: String(totals.orders),
                      note: data.changeNote,
                      change: ordersChange,
                      tone: "sky",
                      icon: ShoppingBag,
                    },
                    {
                      label: "Total Stock Value",
                      value: formatBDT(totals.stockValue),
                      note: `${totals.productCount}টি পণ্য`,
                      tone: "violet",
                      icon: Boxes,
                    },
                  ];

  const revenueDonut = (() => {
    const items = data.topProducts
      .slice(0, 5)
      .map((product, index) => ({
        label: product.title,
        value: product.revenue,
        color: CHART_PALETTE[index % CHART_PALETTE.length],
      }));
    const rest = data.topProducts.slice(5).reduce((sum, product) => sum + product.revenue, 0);
    if (rest > 0) items.push({ label: "অন্যান্য", value: rest, color: CHART_COLORS.slate });
    return items;
  })();

  const statusDonut = data.statuses.map((row, index) => ({
    label: row.label,
    value: row.count,
    color: CHART_PALETTE[index % CHART_PALETTE.length],
  }));

  const stockDonut = [
    {
      label: "Critical",
      value: totals.stockStatusCounts.CRITICAL,
      color: CHART_COLORS.rose,
    },
    { label: "Low Stock", value: totals.stockStatusCounts.LOW, color: CHART_COLORS.amber },
    { label: "Medium", value: totals.stockStatusCounts.MEDIUM, color: CHART_COLORS.sky },
    { label: "Good", value: totals.stockStatusCounts.GOOD, color: CHART_COLORS.emerald },
  ];

  const exportTables: ExportTable[] = [
    {
      title: "Period Summary",
      headers: ["Period", "Orders", "Sales (BDT)", "Cost (BDT)", "Profit (BDT)", "Refunds (BDT)"],
      rows: data.series.map((point) => [
        point.label,
        point.orders,
        point.sales,
        point.purchases,
        point.profit,
        point.refunds,
      ]),
    },
  ];

  if (report === "products") {
    exportTables.push({
      title: "Products",
      headers: ["Product", "SKU", "Sold", "Revenue (BDT)", "Stock"],
      rows: data.topProducts.map((product) => [
        product.title,
        product.sku ?? "-",
        product.quantity,
        product.revenue,
        product.stock,
      ]),
    });
  }
  if (report === "commission") {
    exportTables.push({
      title: "Commissions",
      headers: ["Order", "Product", "Rate (%)", "Amount (BDT)", "Status"],
      rows: data.commissions.map((row) => [
        row.orderNumber,
        row.title,
        row.rate,
        row.amount,
        row.status,
      ]),
    });
  }
  if (report === "inventory" || report === "sales") {
    exportTables.push({
      title: "Stock",
      headers: ["Product", "SKU", "Stock", "Stock Value (BDT)", "Status"],
      rows: data.stockRows.map((row) => [
        row.title,
        row.sku ?? "-",
        row.stock,
        Math.round(row.value),
        STOCK_BADGES[row.status].label,
      ]),
    });
  }
  if (report === "refunds") {
    exportTables.push({
      title: "Refunds",
      headers: ["Order", "Product", "Reason", "Amount (BDT)", "Status"],
      rows: data.refunds.map((row) => [
        row.orderNumber,
        row.title,
        row.reason,
        row.amount,
        REFUND_STATUS_LABELS[row.status] ?? row.status,
      ]),
    });
  }

  return (
    <>
      <style>{`
        @media print {
          body * { visibility: hidden; }
          #seller-reports, #seller-reports * { visibility: visible; }
          #seller-reports {
            position: absolute;
            inset: 0 auto auto 0;
            width: 100%;
            padding: 0;
          }
          .reports-no-print { display: none !important; }
          @page { margin: 12mm; size: A4 landscape; }
        }
      `}</style>

      <div id="seller-reports" className="space-y-5">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold">Reports</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {profile.shop.name} • {data.rangeLabel}
            </p>
          </div>
          <ReportsExport
            fileName={`temobay-${report}-report`}
            shopName={profile.shop.name}
            reportLabel={reportLabel}
            periodLabel={data.periodLabel}
            kpis={kpis.map((kpi) => ({ label: kpi.label, value: kpi.value }))}
            tables={exportTables}
          />
        </header>

        <nav
          className="reports-no-print rounded-2xl border bg-card p-1.5"
          aria-label="Report type"
        >
          <div className="flex flex-wrap gap-1">
            {REPORT_TYPES.map((item) => (
              <Link
                key={item.value}
                href={buildHref({ report: item.value, page: 0 })}
                className={cn(
                  "rounded-xl px-3.5 py-2 text-sm font-medium transition-colors",
                  report === item.value
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:bg-primary/5 hover:text-foreground"
                )}
                aria-current={report === item.value ? "page" : undefined}
              >
                {item.label}
              </Link>
            ))}
          </div>
        </nav>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl border bg-card p-1">
            {REPORT_PERIODS.map((item) => (
              <Link
                key={item.value}
                href={buildHref({ period: item.value, page: 0 })}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
                  period === item.value
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:text-foreground"
                )}
                aria-current={period === item.value ? "page" : undefined}
              >
                {item.label}
              </Link>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Link
              href={buildHref({ page: Math.max(-36, page - 1) })}
              className={cn(
                "inline-flex items-center gap-1 rounded-lg border bg-card px-2.5 py-1.5 font-medium text-muted-foreground transition-colors hover:text-foreground",
                page <= -36 && "pointer-events-none opacity-40"
              )}
            >
              <ChevronLeft className="size-3.5" />
              Previous
            </Link>
            <span className="font-medium">
              {period === "week" ? "Weekly" : period === "month" ? "Monthly" : "Yearly"}:{" "}
              {data.periodLabel}
            </span>
            <Link
              href={buildHref({ page: Math.min(0, page + 1) })}
              className={cn(
                "inline-flex items-center gap-1 rounded-lg border bg-card px-2.5 py-1.5 font-medium text-muted-foreground transition-colors hover:text-foreground",
                page >= 0 && "pointer-events-none opacity-40"
              )}
            >
              Next
              <ChevronRight className="size-3.5" />
            </Link>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {kpis.map((kpi) => (
            <StatCard key={kpi.label} {...kpi} />
          ))}
        </div>

        {report === "sales" && (
          <>
            <div className="grid gap-4 xl:grid-cols-3">
              <Panel
                title="Total Sales"
                subtitle={data.periodLabel}
                action={<span className="text-lg font-bold">{formatBDT(totals.sales)}</span>}
              >
                <MultiLineChart
                  ariaLabel="Total Sales"
                  series={[{ key: "sales", label: "Sales", color: CHART_COLORS.primary }]}
                  points={pointsFor(["sales"])}
                  area
                />
              </Panel>

              <Panel title="Sales & Purchases" subtitle="বিক্রি ও পণ্যের ক্রয়মূল্য">
                <GroupedBarChart
                  ariaLabel="Sales and purchases"
                  series={[
                    { key: "purchases", label: "Purchases", color: CHART_COLORS.amber },
                    { key: "sales", label: "Sales", color: CHART_COLORS.primary },
                  ]}
                  points={pointsFor(["purchases", "sales"])}
                />
              </Panel>

              <Panel
                title="Top Sold Products"
                subtitle={`${data.topProducts.length} Products • By Sales Volume`}
              >
                <DonutChart
                  ariaLabel="Top sold products"
                  items={revenueDonut}
                  centerLabel="Revenue"
                  centerValue={formatBDT(totals.sales)}
                />
              </Panel>
            </div>

            <div className="grid gap-4 xl:grid-cols-3">
              <Panel title="Earnings Analysis" subtitle="রেভিনিউ, খরচ ও লাভ">
                <MultiLineChart
                  ariaLabel="Earnings analysis"
                  series={[
                    { key: "sales", label: "Revenue", color: CHART_COLORS.primary },
                    { key: "purchases", label: "COGS", color: CHART_COLORS.rose },
                    { key: "profit", label: "Gross Profit", color: CHART_COLORS.emerald },
                  ]}
                  points={pointsFor(["sales", "purchases", "profit"])}
                />
              </Panel>

              <Panel title="Inventory Turnover Rate" subtitle="কত সংখ্যক পণ্য বিক্রি হয়েছে">
                <HorizontalBars
                  items={data.topProducts.slice(0, 6).map((product) => ({
                    label: product.title,
                    value: product.quantity,
                    meta: `${product.stock} স্টকে`,
                  }))}
                  color={CHART_COLORS.orange}
                  formatValue={(value) => `${Math.round(value)} পিস`}
                />
              </Panel>

              <Panel title="Stock Alert" subtitle="Inventory Status">
                <ReportTable
                  headers={["Products", "SKU", "Stock", "Status"]}
                  align={["left", "left", "right", "right"]}
                  empty="কোনো পণ্য নেই"
                  rows={data.stockRows.slice(0, 6).map((row) => [
                    <span key="title" className="inline-flex items-center gap-2">
                      <span
                        className="size-2 rounded-full"
                        style={{
                          backgroundColor:
                            row.status === "CRITICAL"
                              ? CHART_COLORS.rose
                              : row.status === "LOW"
                                ? CHART_COLORS.amber
                                : row.status === "MEDIUM"
                                  ? CHART_COLORS.sky
                                  : CHART_COLORS.emerald,
                        }}
                      />
                      <span className="max-w-36 truncate">{row.title}</span>
                    </span>,
                    row.sku ?? "-",
                    <StatusPill
                      key="stock"
                      label={String(row.stock)}
                      className={STOCK_BADGES[row.status].className}
                    />,
                    <StatusPill
                      key="status"
                      label={STOCK_BADGES[row.status].label}
                      className={STOCK_BADGES[row.status].className}
                    />,
                  ])}
                />
              </Panel>
            </div>
          </>
        )}

        {report === "orders" && (
          <>
            <div className="grid gap-4 xl:grid-cols-3">
              <Panel title="Order Growth" subtitle="মোট অর্ডার ও ডেলিভারি">
                <GroupedBarChart
                  ariaLabel="Order growth"
                  series={[
                    { key: "orders", label: "Orders", color: CHART_COLORS.primary },
                    { key: "delivered", label: "Delivered", color: CHART_COLORS.emerald },
                  ]}
                  points={pointsFor(["orders", "delivered"])}
                />
              </Panel>

              <Panel title="Order Status" subtitle="অর্ডারের অবস্থা অনুযায়ী ভাগ">
                <DonutChart
                  ariaLabel="Order status distribution"
                  items={statusDonut}
                  centerLabel="Orders"
                  centerValue={String(totals.orders)}
                />
              </Panel>

              <Panel title="Average Order Value" subtitle="প্রতি অর্ডারের গড় মূল্য">
                <MultiLineChart
                  ariaLabel="Average order value"
                  series={[{ key: "aov", label: "AOV", color: CHART_COLORS.violet }]}
                  points={data.series.map((point) => ({
                    label: point.label,
                    values: [
                      point.orders > 0
                        ? point.sales / Math.max(1, point.orders - point.cancelled)
                        : 0,
                    ],
                  }))}
                  area
                />
              </Panel>
            </div>

            <Panel title="Order Report" subtitle="সময় অনুযায়ী অর্ডারের বিস্তারিত">
              <ReportTable
                headers={["Period", "Orders", "Delivered", "Cancelled", "Revenue", "AOV"]}
                align={["left", "right", "right", "right", "right", "right"]}
                empty="এই সময়ে কোনো অর্ডার নেই"
                rows={data.series.map((point) => [
                  point.label,
                  point.orders,
                  point.delivered,
                  point.cancelled,
                  formatBDT(point.sales),
                  formatBDT(
                    point.orders > 0
                      ? point.sales / Math.max(1, point.orders - point.cancelled)
                      : 0
                  ),
                ])}
              />
            </Panel>
          </>
        )}

        {report === "products" && (
          <>
            <div className="grid gap-4 xl:grid-cols-3">
              <Panel title="Top Products" subtitle="রেভিনিউ অনুযায়ী সেরা পণ্য">
                <HorizontalBars
                  items={data.topProducts.slice(0, 6).map((product) => ({
                    label: product.title,
                    value: product.revenue,
                    meta: `${product.quantity} পিস`,
                  }))}
                  formatValue={compactMoney}
                />
              </Panel>

              <Panel title="Sales by Category" subtitle="ক্যাটাগরি অনুযায়ী বিক্রি">
                <DonutChart
                  ariaLabel="Sales by category"
                  items={data.categories.map((category, index) => ({
                    label: category.name,
                    value: category.revenue,
                    color: CHART_PALETTE[index % CHART_PALETTE.length],
                  }))}
                  centerLabel="Categories"
                  centerValue={String(data.categories.length)}
                />
              </Panel>

              <Panel title="Revenue vs Cost" subtitle="বিক্রি ও ক্রয়মূল্যের তুলনা">
                <GroupedBarChart
                  ariaLabel="Revenue versus cost"
                  series={[
                    { key: "cost", label: "Cost", color: CHART_COLORS.amber },
                    { key: "revenue", label: "Revenue", color: CHART_COLORS.emerald },
                  ]}
                  points={pointsFor(["purchases", "sales"])}
                />
              </Panel>
            </div>

            <Panel title="Product Report" subtitle="পণ্যভিত্তিক বিক্রি, লাভ ও স্টক">
              <ReportTable
                headers={["Product", "SKU", "Sold", "Revenue", "Profit", "Stock", "Status"]}
                align={["left", "left", "right", "right", "right", "right", "right"]}
                empty="এই সময়ে কোনো পণ্য বিক্রি হয়নি"
                rows={data.topProducts.map((product) => [
                  <span key="title" className="font-medium">
                    {product.title}
                  </span>,
                  product.sku ?? "-",
                  `${product.quantity} Pcs`,
                  formatBDT(product.revenue),
                  formatBDT(product.profit),
                  product.stock,
                  <StatusPill
                    key="status"
                    label={
                      product.stock <= 0
                        ? "Out of Stock"
                        : product.stock <= 5
                          ? "Low Stock"
                          : "In Stock"
                    }
                    className={STOCK_BADGES[
                      product.stock <= 0 ? "CRITICAL" : product.stock <= 5 ? "LOW" : "GOOD"
                    ].className}
                  />,
                ])}
              />
            </Panel>
          </>
        )}

        {report === "profit-loss" && (
          <>
            <div className="grid gap-4 xl:grid-cols-3">
              <Panel title="Earnings Analysis" subtitle="রেভিনিউ, COGS ও গ্রস প্রফিট">
                <MultiLineChart
                  ariaLabel="Earnings analysis"
                  series={[
                    { key: "sales", label: "Revenue", color: CHART_COLORS.primary },
                    { key: "purchases", label: "COGS", color: CHART_COLORS.rose },
                    { key: "profit", label: "Gross Profit", color: CHART_COLORS.emerald },
                  ]}
                  points={pointsFor(["sales", "purchases", "profit"])}
                />
              </Panel>

              <Panel title="Profit Margin Trend" subtitle="প্রতি সময়ে লাভের হার">
                <MultiLineChart
                  ariaLabel="Profit margin trend"
                  series={[{ key: "margin", label: "Margin", color: CHART_COLORS.violet }]}
                  points={data.series.map((point) => ({
                    label: point.label,
                    values: [point.sales > 0 ? (point.profit / point.sales) * 100 : 0],
                  }))}
                  formatValue={(value) => `${value.toFixed(0)}%`}
                  area
                />
              </Panel>

              <Panel title="Cost Breakdown" subtitle="এই সময়ের খরচের বিভাজন">
                <HorizontalBars
                  items={[
                    { label: "Cost of Goods", value: totals.purchases },
                    { label: "Commission", value: totals.commission },
                    { label: "Refunds", value: totals.refundAmount },
                    { label: "Net Profit", value: Math.max(0, totals.profit) },
                  ]}
                  formatValue={compactMoney}
                  color={CHART_COLORS.sky}
                />
                <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-lg bg-muted/50 p-3">
                    <p className="text-muted-foreground">Revenue</p>
                    <p className="mt-1 font-semibold">{formatBDT(totals.sales)}</p>
                  </div>
                  <div className="rounded-lg bg-muted/50 p-3">
                    <p className="text-muted-foreground">Profit Margin</p>
                    <p className="mt-1 font-semibold text-emerald-600">
                      {totals.profitMargin.toFixed(1)}%
                    </p>
                  </div>
                </div>
              </Panel>
            </div>

            <Panel title="Profit & Loss Report" subtitle="সময় অনুযায়ী লাভ-ক্ষতির হিসাব">
              <ReportTable
                headers={[
                  "Period",
                  "Revenue",
                  "COGS",
                  "Commission",
                  "Refunds",
                  "Gross Profit",
                  "Margin",
                ]}
                align={["left", "right", "right", "right", "right", "right", "right"]}
                empty="এই সময়ে কোনো লেনদেন নেই"
                rows={data.series.map((point) => [
                  point.label,
                  formatBDT(point.sales),
                  formatBDT(point.purchases),
                  formatBDT(point.commission),
                  formatBDT(point.refunds),
                  formatBDT(point.profit),
                  `${point.sales > 0 ? ((point.profit / point.sales) * 100).toFixed(1) : "0.0"}%`,
                ])}
              />
              <div className="mt-4 flex flex-wrap gap-3 text-xs">
                {[
                  { label: "Total Revenue", value: formatBDT(totals.sales) },
                  { label: "Total Cost", value: formatBDT(totals.purchases) },
                  { label: "Total Commission", value: formatBDT(totals.commission) },
                  { label: "Total Refund", value: formatBDT(totals.refundAmount) },
                  { label: "Net Profit", value: formatBDT(totals.profit) },
                ].map((item) => (
                  <span
                    key={item.label}
                    className="inline-flex items-center gap-2 rounded-lg bg-muted/50 px-3 py-1.5"
                  >
                    <span className="text-muted-foreground">{item.label}</span>
                    <span className="font-semibold">{item.value}</span>
                  </span>
                ))}
              </div>
            </Panel>
          </>
        )}

        {report === "commission" && (
          <>
            <div className="grid gap-4 xl:grid-cols-3">
              <Panel title="Commission by Period" subtitle="কমিশনের ধারা">
                <GroupedBarChart
                  ariaLabel="Commission by period"
                  series={[{ key: "commission", label: "Commission", color: CHART_COLORS.primary }]}
                  points={pointsFor(["commission"])}
                />
              </Panel>

              <Panel title="Commission Status" subtitle="পরিশোধিত ও পেন্ডিং">
                <DonutChart
                  ariaLabel="Commission status"
                  items={[
                    { label: "Paid", value: totals.paidCommission, color: CHART_COLORS.emerald },
                    { label: "Pending", value: totals.pendingCommission, color: CHART_COLORS.amber },
                  ]}
                  centerLabel="Commission"
                  centerValue={formatBDT(totals.commission)}
                />
              </Panel>

              <Panel title="Commission Share" subtitle="বিক্রির অনুপাতে কমিশন">
                <HorizontalBars
                  items={[
                    { label: "Sales", value: totals.sales },
                    { label: "Commission", value: totals.commission },
                    { label: "Net Earnings", value: Math.max(0, totals.netEarnings) },
                  ]}
                  formatValue={compactMoney}
                  color={CHART_COLORS.violet}
                />
                <p className="mt-4 rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground">
                  কার্যকর কমিশন রেট{" "}
                  <span className="font-semibold text-foreground">
                    {totals.commissionRate.toFixed(2)}%
                  </span>{" "}
                  • {data.commissions.length}টি কমিশন এন্ট্রি
                </p>
              </Panel>
            </div>

            <Panel title="Commission Report" subtitle="সাম্প্রতিক কমিশন এন্ট্রি">
              <ReportTable
                headers={["Order", "Product", "Rate", "Amount", "Status"]}
                align={["left", "left", "right", "right", "right"]}
                empty="এই সময়ে কোনো কমিশন নেই"
                rows={data.commissions.map((row) => [
                  row.orderNumber,
                  <span key="title" className="font-medium">
                    {row.title}
                  </span>,
                  `${row.rate.toFixed(2)}%`,
                  formatBDT(row.amount),
                  <StatusPill
                    key="status"
                    label={row.status === "PAID" ? "পরিশোধিত" : "পেন্ডিং"}
                    className={
                      row.status === "PAID"
                        ? "bg-emerald-500/10 text-emerald-600"
                        : "bg-amber-500/10 text-amber-700"
                    }
                  />,
                ])}
              />
            </Panel>
          </>
        )}

        {report === "inventory" && (
          <>
            <div className="grid gap-4 xl:grid-cols-3">
              <Panel title="Inventory Turnover" subtitle="এই সময়ে সবচেয়ে বেশি বিক্রি">
                <HorizontalBars
                  items={data.topProducts.slice(0, 6).map((product) => ({
                    label: product.title,
                    value: product.quantity,
                    meta: `${product.stock} স্টকে`,
                  }))}
                  color={CHART_COLORS.orange}
                  formatValue={(value) => `${Math.round(value)} পিস`}
                />
              </Panel>

              <Panel title="Stock by Status" subtitle="স্টকের অবস্থা অনুযায়ী পণ্য">
                <DonutChart
                  ariaLabel="Stock by status"
                  items={stockDonut}
                  centerLabel="Products"
                  centerValue={String(totals.productCount)}
                />
              </Panel>

              <Panel title="Highest Stock Value" subtitle="স্টক মূল্য অনুযায়ী পণ্য">
                <HorizontalBars
                  items={[...data.stockRows]
                    .sort((a, b) => b.value - a.value)
                    .slice(0, 6)
                    .map((row) => ({
                      label: row.title,
                      value: row.value,
                      meta: `${row.stock} পিস`,
                    }))}
                  formatValue={compactMoney}
                  color={CHART_COLORS.teal}
                />
              </Panel>
            </div>

            <Panel title="Inventory Report" subtitle="পণ্যভিত্তিক স্টক ও মূল্য">
              <ReportTable
                headers={["Product", "SKU", "Stock", "Unit Price", "Stock Value", "Status"]}
                align={["left", "left", "right", "right", "right", "right"]}
                empty="কোনো পণ্য নেই"
                rows={data.stockRows.map((row) => [
                  <span key="title" className="font-medium">
                    {row.title}
                  </span>,
                  row.sku ?? "-",
                  row.stock,
                  formatBDT(row.price),
                  formatBDT(row.value),
                  <StatusPill
                    key="status"
                    label={STOCK_BADGES[row.status].label}
                    className={STOCK_BADGES[row.status].className}
                  />,
                ])}
              />
            </Panel>
          </>
        )}

        {report === "refunds" && (
          <>
            <div className="grid gap-4 xl:grid-cols-3">
              <Panel title="Refunds by Period" subtitle="সময় অনুযায়ী রিফান্ড">
                <GroupedBarChart
                  ariaLabel="Refunds by period"
                  series={[{ key: "refunds", label: "Refunds", color: CHART_COLORS.rose }]}
                  points={pointsFor(["refunds"])}
                />
              </Panel>

              <Panel title="Refund Status" subtitle="রিফান্ড রিকোয়েস্টের অবস্থা">
                <DonutChart
                  ariaLabel="Refund status"
                  items={["REQUESTED", "APPROVED", "REFUNDED", "REJECTED"].map(
                    (status, index) => ({
                      label: REFUND_STATUS_LABELS[status] ?? status,
                      value: data.refunds.filter((row) => row.status === status).length,
                      color: CHART_PALETTE[index % CHART_PALETTE.length],
                    })
                  )}
                  centerLabel="Requests"
                  centerValue={String(totals.refunds)}
                />
              </Panel>

              <Panel title="Refund Rate" subtitle="বিক্রির অনুপাতে রিফান্ড">
                <MultiLineChart
                  ariaLabel="Refund rate"
                  series={[{ key: "rate", label: "Refund Rate", color: CHART_COLORS.rose }]}
                  points={data.series.map((point) => ({
                    label: point.label,
                    values: [point.sales > 0 ? (point.refunds / point.sales) * 100 : 0],
                  }))}
                  formatValue={(value) => `${value.toFixed(0)}%`}
                  area
                />
                <div className="mt-2 grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-lg bg-muted/50 p-3">
                    <p className="text-muted-foreground">Refund Amount</p>
                    <p className="mt-1 font-semibold">{formatBDT(totals.refundAmount)}</p>
                  </div>
                  <div className="rounded-lg bg-muted/50 p-3">
                    <p className="text-muted-foreground">Pending</p>
                    <p className="mt-1 font-semibold">{totals.pendingRefunds}টি</p>
                  </div>
                </div>
              </Panel>
            </div>

            <Panel title="Refund Report" subtitle="রিফান্ড ও রিটার্ন রিকোয়েস্টের তালিকা">
              <ReportTable
                headers={["Order", "Product", "Reason", "Amount", "Status", "Date"]}
                align={["left", "left", "left", "right", "right", "right"]}
                empty="এই সময়ে কোনো রিফান্ড নেই"
                rows={data.refunds.map((row) => [
                  row.orderNumber,
                  <span key="title" className="font-medium">
                    {row.title}
                  </span>,
                  <span key="reason" className="text-muted-foreground">
                    {row.reason}
                  </span>,
                  formatBDT(row.amount),
                  <StatusPill
                    key="status"
                    label={REFUND_STATUS_LABELS[row.status] ?? row.status}
                    className={
                      row.status === "REFUNDED"
                        ? "bg-rose-500/10 text-rose-600"
                        : row.status === "APPROVED"
                          ? "bg-emerald-500/10 text-emerald-600"
                          : row.status === "REJECTED"
                            ? "bg-muted text-muted-foreground"
                            : "bg-amber-500/10 text-amber-700"
                    }
                  />,
                  new Intl.DateTimeFormat("bn-BD", { dateStyle: "medium" }).format(row.createdAt),
                ])}
              />
            </Panel>
          </>
        )}

        <p className="reports-no-print text-xs text-muted-foreground">
          রিপোর্টটি {profile.shop.name}-এর অর্ডার, পণ্য, কমিশন ও রিফান্ড ডেটা থেকে তৈরি। PDF ডাউনলোডে
          ব্রাউজারের প্রিন্ট ডায়ালগ থেকে “Save as PDF” নির্বাচন করুন।
        </p>
      </div>
    </>
  );
}
