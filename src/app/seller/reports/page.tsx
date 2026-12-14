import Link from "next/link";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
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
import { resolveSellerProfile } from "@/lib/seller-context";
import { formatBDT, dateLocaleFor } from "@/lib/format";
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
export async function generateMetadata() {
  const t = await getTranslations("SellerReports");
  return { title: t("title") };
}

const TONES = {
  primary: "bg-primary/10 text-primary",
  emerald: "bg-emerald-500/10 text-emerald-600",
  sky: "bg-sky-500/10 text-sky-600",
  amber: "bg-amber-500/10 text-amber-600",
  rose: "bg-rose-500/10 text-rose-600",
  violet: "bg-violet-500/10 text-violet-600",
};

const STOCK_BADGE_KEYS: Record<StockRow["status"], string> = {
  CRITICAL: "stockCritical",
  LOW: "stockLow",
  MEDIUM: "stockMedium",
  GOOD: "stockGood",
};

const STOCK_BADGES: Record<StockRow["status"], { className: string }> = {
  CRITICAL: { className: "bg-rose-500/10 text-rose-600" },
  LOW: { className: "bg-amber-500/10 text-amber-700" },
  MEDIUM: { className: "bg-sky-500/10 text-sky-600" },
  GOOD: { className: "bg-emerald-500/10 text-emerald-600" },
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

  const t = await getTranslations("SellerReports");
  const tRefund = await getTranslations("RefundStatus");
  const dateLocale = dateLocaleFor(await getLocale());
  const stockLabel = (status: StockRow["status"]) => t(STOCK_BADGE_KEYS[status]);
  const refundLabel = (status: string) => (tRefund.has(status) ? tRefund(status) : status);

  const profile = await resolveSellerProfile(session);
  if (!profile || profile.status !== "APPROVED" || !profile.shop) {
    redirect("/access-denied");
  }

  const sp = (await searchParams) ?? {};
  const report = parseReportType(sp.report);
  const period = parseReportPeriod(sp.period);
  const page = parseReportPage(sp.page);
  const data = await getSellerReports(profile.id, report, period, page, dateLocaleFor(await getLocale()));
  const totals = data.totals;
  const reportLabel = t(`type.${report}`);
  const tOrderStatus = await getTranslations("OrderStatus");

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
            label: t("totalOrder"),
            value: String(totals.orders),
            note: data.changeNote,
            change: ordersChange,
            tone: "primary",
            icon: ShoppingBag,
          },
          {
            label: t("deliveredOrder"),
            value: String(totals.deliveredOrders),
            note: t("noteConversion", { value: totals.conversionRate.toFixed(1) }),
            tone: "emerald",
            icon: Truck,
          },
          {
            label: t("inProgress"),
            value: String(totals.pendingOrders),
            note: t("noteProcessing"),
            tone: "amber",
            icon: ClipboardList,
          },
          {
            label: t("cancelledReturned"),
            value: String(totals.cancelledOrders),
            note: t("noteCancelled"),
            tone: "rose",
            icon: RotateCcw,
          },
        ]
      : report === "products"
        ? [
            {
              label: t("totalProducts"),
              value: String(totals.productCount),
              note: t("noteStockUnitsInStock", { count: totals.stockUnits }),
              tone: "primary",
              icon: Package,
            },
            {
              label: t("unitsSold"),
              value: String(totals.unitsSold),
              note: data.changeNote,
              tone: "emerald",
              icon: Boxes,
            },
            {
              label: t("productRevenue"),
              value: formatBDT(totals.sales),
              note: data.changeNote,
              change: salesChange,
              tone: "sky",
              icon: TrendingUp,
            },
            {
              label: t("stockValue"),
              value: formatBDT(totals.stockValue),
              note: t("noteCurrentStockValue"),
              tone: "violet",
              icon: Wallet,
            },
          ]
        : report === "profit-loss"
          ? [
              {
                label: t("revenue"),
                value: formatBDT(totals.sales),
                note: data.changeNote,
                change: salesChange,
                tone: "primary",
                icon: TrendingUp,
              },
              {
                label: t("costOfGoods"),
                value: formatBDT(totals.purchases),
                note: t("noteProductCost"),
                tone: "amber",
                icon: Receipt,
              },
              {
                label: t("grossProfit"),
                value: formatBDT(totals.profit),
                note: t("noteAfterAllCost"),
                tone: totals.profit >= 0 ? "emerald" : "rose",
                icon: Wallet,
              },
              {
                label: t("profitMargin"),
                value: `${totals.profitMargin.toFixed(1)}%`,
                note: t("noteRevenueShare"),
                tone: "sky",
                icon: Percent,
              },
            ]
          : report === "commission"
            ? [
                {
                  label: t("totalCommission"),
                  value: formatBDT(totals.commission),
                  note: t("notePlatformCommission"),
                  tone: "primary",
                  icon: HandCoins,
                },
                {
                  label: t("paidCommission"),
                  value: formatBDT(totals.paidCommission),
                  note: t("notePaid"),
                  tone: "emerald",
                  icon: Wallet,
                },
                {
                  label: t("pendingCommission"),
                  value: formatBDT(totals.pendingCommission),
                  note: t("noteUnpaid"),
                  tone: "amber",
                  icon: ClipboardList,
                },
                {
                  label: t("commissionRate"),
                  value: `${totals.commissionRate.toFixed(1)}%`,
                  note: t("noteSaleShare"),
                  tone: "sky",
                  icon: Percent,
                },
              ]
            : report === "inventory"
              ? [
                  {
                    label: t("stockValue"),
                    value: formatBDT(totals.stockValue),
                    note: t("noteStockUnits", { count: totals.stockUnits }),
                    tone: "primary",
                    icon: Boxes,
                  },
                  {
                    label: t("totalProducts"),
                    value: String(totals.productCount),
                    note: t("noteStockUnitsInStock", { count: totals.stockUnits }),
                    tone: "sky",
                    icon: Package,
                  },
                  {
                    label: t("lowStock"),
                    value: String(totals.lowStockCount),
                    note: t("noteLowStock"),
                    tone: "amber",
                    icon: AlertTriangle,
                  },
                  {
                    label: t("outOfStock"),
                    value: String(totals.outOfStockCount),
                    note: t("noteOutOfStock"),
                    tone: "rose",
                    icon: AlertTriangle,
                  },
                ]
              : report === "refunds"
                ? [
                    {
                      label: t("refundRequests"),
                      value: String(totals.refunds),
                      note: data.changeNote,
                      tone: "primary",
                      icon: RotateCcw,
                    },
                    {
                      label: t("refundAmount"),
                      value: formatBDT(totals.refundAmount),
                      note: t("noteApprovedRefund"),
                      tone: "rose",
                      icon: Wallet,
                    },
                    {
                      label: t("refundRate"),
                      value: `${totals.refundRate.toFixed(1)}%`,
                      note: t("noteSaleShare"),
                      tone: "amber",
                      icon: Percent,
                    },
                    {
                      label: t("pendingRequests"),
                      value: String(totals.pendingRefunds),
                      note: t("notePendingApproval"),
                      tone: "sky",
                      icon: ClipboardList,
                    },
                  ]
                : [
                    {
                      label: t("totalSale"),
                      value: formatBDT(totals.sales),
                      note: data.changeNote,
                      change: salesChange,
                      tone: "primary",
                      icon: TrendingUp,
                    },
                    {
                      label: t("totalEarnings"),
                      value: formatBDT(totals.netEarnings),
                      note: t("noteAfterCommission"),
                      tone: "emerald",
                      icon: Wallet,
                    },
                    {
                      label: t("totalOrder"),
                      value: String(totals.orders),
                      note: data.changeNote,
                      change: ordersChange,
                      tone: "sky",
                      icon: ShoppingBag,
                    },
                    {
                      label: t("totalStockValue"),
                      value: formatBDT(totals.stockValue),
                      note: t("noteProducts", { count: totals.productCount }),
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
    if (rest > 0) items.push({ label: t("others"), value: rest, color: CHART_COLORS.slate });
    return items;
  })();

  const statusDonut = data.statuses.map((row, index) => ({
    label: tOrderStatus(row.status),
    value: row.count,
    color: CHART_PALETTE[index % CHART_PALETTE.length],
  }));

  const stockDonut = [
    {
      label: t("critical"),
      value: totals.stockStatusCounts.CRITICAL,
      color: CHART_COLORS.rose,
    },
    { label: t("lowStock"), value: totals.stockStatusCounts.LOW, color: CHART_COLORS.amber },
    { label: t("medium"), value: totals.stockStatusCounts.MEDIUM, color: CHART_COLORS.sky },
    { label: t("good"), value: totals.stockStatusCounts.GOOD, color: CHART_COLORS.emerald },
  ];

  const exportTables: ExportTable[] = [
    {
      title: t("periodSummary"),
      headers: [t("period"), t("orders"), t("salesBdt"), t("costBdt"), t("profitBdt"), t("refundsBdt")],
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
      title: t("products"),
      headers: [t("product"), "SKU", t("sold"), t("revenueBdt"), t("stock")],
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
      title: t("commissions"),
      headers: [t("order"), t("product"), t("ratePercent"), t("amountBdt"), t("status")],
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
      title: t("stock"),
      headers: [t("product"), "SKU", t("stock"), t("stockValueBdt"), t("status")],
      rows: data.stockRows.map((row) => [
        row.title,
        row.sku ?? "-",
        row.stock,
        Math.round(row.value),
        stockLabel(row.status),
      ]),
    });
  }
  if (report === "refunds") {
    exportTables.push({
      title: t("refunds"),
      headers: [t("order"), t("product"), t("reason"), t("amountBdt"), t("status")],
      rows: data.refunds.map((row) => [
        row.orderNumber,
        row.title,
        row.reason,
        row.amount,
        refundLabel(row.status),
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
            <h1 className="text-2xl font-bold">{t("title")}</h1>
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
          aria-label={t("reportType")}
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
                {t(`type.${item.value}`)}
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
                {t(`period.${item.value}`)}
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
              {t("previous")}
            </Link>
            <span className="font-medium">
              {period === "week" ? t("weekly") : period === "month" ? t("monthly") : t("yearly")}:{" "}
              {data.periodLabel}
            </span>
            <Link
              href={buildHref({ page: Math.min(0, page + 1) })}
              className={cn(
                "inline-flex items-center gap-1 rounded-lg border bg-card px-2.5 py-1.5 font-medium text-muted-foreground transition-colors hover:text-foreground",
                page >= 0 && "pointer-events-none opacity-40"
              )}
            >
              {t("next")}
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
                title={t("totalSales")}
                subtitle={data.periodLabel}
                action={<span className="text-lg font-bold">{formatBDT(totals.sales)}</span>}
              >
                <MultiLineChart
                  ariaLabel={t("totalSales")}
                  series={[{ key: "sales", label: t("sales"), color: CHART_COLORS.primary }]}
                  points={pointsFor(["sales"])}
                  area
                />
              </Panel>

              <Panel title={t("salesPurchases")} subtitle={t("subSalesPurchases")}>
                <GroupedBarChart
                  ariaLabel={t("salesAndPurchases")}
                  series={[
                    { key: "purchases", label: t("purchases"), color: CHART_COLORS.amber },
                    { key: "sales", label: t("sales"), color: CHART_COLORS.primary },
                  ]}
                  points={pointsFor(["purchases", "sales"])}
                />
              </Panel>

              <Panel
                title={t("topSoldProducts")}
                subtitle={`${data.topProducts.length} Products • By Sales Volume`}
              >
                <DonutChart
                  ariaLabel={t("topSoldProducts2")}
                  items={revenueDonut}
                  centerLabel={t("revenue")}
                  centerValue={formatBDT(totals.sales)}
                />
              </Panel>
            </div>

            <div className="grid gap-4 xl:grid-cols-3">
              <Panel title={t("earningsAnalysis")} subtitle={t("subEarnings")}>
                <MultiLineChart
                  ariaLabel={t("earningsAnalysis")}
                  series={[
                    { key: "sales", label: t("revenue"), color: CHART_COLORS.primary },
                    { key: "purchases", label: "COGS", color: CHART_COLORS.rose },
                    { key: "profit", label: t("grossProfit"), color: CHART_COLORS.emerald },
                  ]}
                  points={pointsFor(["sales", "purchases", "profit"])}
                />
              </Panel>

              <Panel title={t("inventoryTurnoverRate")} subtitle={t("subInventoryTurnoverRate")}>
                <HorizontalBars
                  items={data.topProducts.slice(0, 6).map((product) => ({
                    label: product.title,
                    value: product.quantity,
                    meta: t("stockMeta", { count: product.stock }),
                  }))}
                  color={CHART_COLORS.orange}
                  formatValue={(value) => t("piecesValue", { count: Math.round(value) })}
                />
              </Panel>

              <Panel title={t("stockAlert")} subtitle={t("inventoryStatus")}>
                <ReportTable
                  headers={[t("products"), "SKU", t("stock"), t("status")]}
                  align={["left", "left", "right", "right"]}
                  empty={t("noProducts")}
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
                      label={stockLabel(row.status)}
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
              <Panel title={t("orderGrowth")} subtitle={t("subOrderGrowth")}>
                <GroupedBarChart
                  ariaLabel={t("orderGrowth")}
                  series={[
                    { key: "orders", label: t("orders"), color: CHART_COLORS.primary },
                    { key: "delivered", label: t("delivered"), color: CHART_COLORS.emerald },
                  ]}
                  points={pointsFor(["orders", "delivered"])}
                />
              </Panel>

              <Panel title={t("orderStatus")} subtitle={t("subOrderStatus")}>
                <DonutChart
                  ariaLabel={t("orderStatusDistribution")}
                  items={statusDonut}
                  centerLabel={t("orders")}
                  centerValue={String(totals.orders)}
                />
              </Panel>

              <Panel title={t("averageOrderValue")} subtitle={t("subAvgOrder")}>
                <MultiLineChart
                  ariaLabel={t("averageOrderValue")}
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

            <Panel title={t("orderReport")} subtitle={t("subOrderReport")}>
              <ReportTable
                headers={[t("period"), t("orders"), t("delivered"), t("cancelled"), t("revenue"), "AOV"]}
                align={["left", "right", "right", "right", "right", "right"]}
                empty={t("noOrdersRange")}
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
              <Panel title={t("topProducts")} subtitle={t("subTopProducts")}>
                <HorizontalBars
                  items={data.topProducts.slice(0, 6).map((product) => ({
                    label: product.title,
                    value: product.revenue,
                    meta: t("piecesValue", { count: product.quantity }),
                  }))}
                  formatValue={compactMoney}
                />
              </Panel>

              <Panel title={t("salesByCategory")} subtitle={t("subSalesByCategory")}>
                <DonutChart
                  ariaLabel={t("salesByCategory")}
                  items={data.categories.map((category, index) => ({
                    label: category.name,
                    value: category.revenue,
                    color: CHART_PALETTE[index % CHART_PALETTE.length],
                  }))}
                  centerLabel={t("categories")}
                  centerValue={String(data.categories.length)}
                />
              </Panel>

              <Panel title={t("revenueVsCost")} subtitle={t("subRevenueVsCost")}>
                <GroupedBarChart
                  ariaLabel={t("revenueVersusCost")}
                  series={[
                    { key: "cost", label: t("cost"), color: CHART_COLORS.amber },
                    { key: "revenue", label: t("revenue"), color: CHART_COLORS.emerald },
                  ]}
                  points={pointsFor(["purchases", "sales"])}
                />
              </Panel>
            </div>

            <Panel title={t("productReport")} subtitle={t("subProductReport")}>
              <ReportTable
                headers={[t("product"), "SKU", t("sold"), t("revenue"), t("profit"), t("stock"), t("status")]}
                align={["left", "left", "right", "right", "right", "right", "right"]}
                empty={t("noSalesRange")}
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
                        ? t("outOfStock")
                        : product.stock <= 5
                          ? t("lowStock")
                          : t("inStock")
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
              <Panel title={t("earningsAnalysis")} subtitle={t("subEarningsCogs")}>
                <MultiLineChart
                  ariaLabel={t("earningsAnalysis")}
                  series={[
                    { key: "sales", label: t("revenue"), color: CHART_COLORS.primary },
                    { key: "purchases", label: "COGS", color: CHART_COLORS.rose },
                    { key: "profit", label: t("grossProfit"), color: CHART_COLORS.emerald },
                  ]}
                  points={pointsFor(["sales", "purchases", "profit"])}
                />
              </Panel>

              <Panel title={t("profitMarginTrend")} subtitle={t("subProfitMargin")}>
                <MultiLineChart
                  ariaLabel={t("profitMarginTrend")}
                  series={[{ key: "margin", label: t("margin"), color: CHART_COLORS.violet }]}
                  points={data.series.map((point) => ({
                    label: point.label,
                    values: [point.sales > 0 ? (point.profit / point.sales) * 100 : 0],
                  }))}
                  formatValue={(value) => `${value.toFixed(0)}%`}
                  area
                />
              </Panel>

              <Panel title={t("costBreakdown")} subtitle={t("subCostBreakdown")}>
                <HorizontalBars
                  items={[
                    { label: t("costOfGoods"), value: totals.purchases },
                    { label: t("commission"), value: totals.commission },
                    { label: t("refunds"), value: totals.refundAmount },
                    { label: t("netProfit"), value: Math.max(0, totals.profit) },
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

            <Panel title={t("profitLoss")} subtitle={t("subProfitLoss")}>
              <ReportTable
                headers={[
                  t("period"),
                  t("revenue"),
                  t("cogs"),
                  t("commission"),
                  t("refunds"),
                  t("grossProfit"),
                  t("margin"),
                ]}
                align={["left", "right", "right", "right", "right", "right", "right"]}
                empty={t("noTransactionsRange")}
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
                  { label: t("totalRevenue"), value: formatBDT(totals.sales) },
                  { label: t("totalCost"), value: formatBDT(totals.purchases) },
                  { label: t("totalCommission"), value: formatBDT(totals.commission) },
                  { label: t("totalRefund"), value: formatBDT(totals.refundAmount) },
                  { label: t("netProfit"), value: formatBDT(totals.profit) },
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
              <Panel title={t("commissionByPeriod")} subtitle={t("subCommissionByPeriod")}>
                <GroupedBarChart
                  ariaLabel={t("commissionByPeriod")}
                  series={[{ key: "commission", label: t("commission"), color: CHART_COLORS.primary }]}
                  points={pointsFor(["commission"])}
                />
              </Panel>

              <Panel title={t("commissionStatus")} subtitle={t("subCommissionStatus")}>
                <DonutChart
                  ariaLabel={t("commissionStatus")}
                  items={[
                    { label: t("paid"), value: totals.paidCommission, color: CHART_COLORS.emerald },
                    { label: t("pending"), value: totals.pendingCommission, color: CHART_COLORS.amber },
                  ]}
                  centerLabel={t("commission")}
                  centerValue={formatBDT(totals.commission)}
                />
              </Panel>

              <Panel title={t("commissionShare")} subtitle={t("subCommissionShare")}>
                <HorizontalBars
                  items={[
                    { label: t("sales"), value: totals.sales },
                    { label: t("commission"), value: totals.commission },
                    { label: t("netEarnings"), value: Math.max(0, totals.netEarnings) },
                  ]}
                  formatValue={compactMoney}
                  color={CHART_COLORS.violet}
                />
                <p className="mt-4 rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground">
                  {t("effectiveRate")}{" "}
                  <span className="font-semibold text-foreground">
                    {totals.commissionRate.toFixed(2)}%
                  </span>{" "}
                  {t("commissionEntries", { count: data.commissions.length })}
                </p>
              </Panel>
            </div>

            <Panel title={t("commissionReport")} subtitle={t("subCommissionReport")}>
              <ReportTable
                headers={[t("order"), t("product"), t("rate"), t("amount"), t("status")]}
                align={["left", "left", "right", "right", "right"]}
                empty={t("noCommissionRange")}
                rows={data.commissions.map((row) => [
                  row.orderNumber,
                  <span key="title" className="font-medium">
                    {row.title}
                  </span>,
                  `${row.rate.toFixed(2)}%`,
                  formatBDT(row.amount),
                  <StatusPill
                    key="status"
                    label={row.status === "PAID" ? t("statusPaid") : t("statusPending")}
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
              <Panel title={t("inventoryTurnover")} subtitle={t("subInventoryTurnover")}>
                <HorizontalBars
                  items={data.topProducts.slice(0, 6).map((product) => ({
                    label: product.title,
                    value: product.quantity,
                    meta: t("stockMeta", { count: product.stock }),
                  }))}
                  color={CHART_COLORS.orange}
                  formatValue={(value) => t("piecesValue", { count: Math.round(value) })}
                />
              </Panel>

              <Panel title={t("stockByStatus")} subtitle={t("subStockByStatus")}>
                <DonutChart
                  ariaLabel={t("stockByStatus")}
                  items={stockDonut}
                  centerLabel={t("products")}
                  centerValue={String(totals.productCount)}
                />
              </Panel>

              <Panel title={t("highestStockValue")} subtitle={t("subHighestStock")}>
                <HorizontalBars
                  items={[...data.stockRows]
                    .sort((a, b) => b.value - a.value)
                    .slice(0, 6)
                    .map((row) => ({
                      label: row.title,
                      value: row.value,
                      meta: t("piecesValue", { count: row.stock }),
                    }))}
                  formatValue={compactMoney}
                  color={CHART_COLORS.teal}
                />
              </Panel>
            </div>

            <Panel title={t("inventoryReport")} subtitle={t("subInventoryReport")}>
              <ReportTable
                headers={[t("product"), "SKU", t("stock"), t("unitPrice"), t("stockValue"), t("status")]}
                align={["left", "left", "right", "right", "right", "right"]}
                empty={t("noProducts")}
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
                    label={stockLabel(row.status)}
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
              <Panel title={t("refundsByPeriod")} subtitle={t("subRefundsByPeriod")}>
                <GroupedBarChart
                  ariaLabel={t("refundsByPeriod")}
                  series={[{ key: "refunds", label: t("refunds"), color: CHART_COLORS.rose }]}
                  points={pointsFor(["refunds"])}
                />
              </Panel>

              <Panel title={t("refundStatus")} subtitle={t("subRefundStatus")}>
                <DonutChart
                  ariaLabel={t("refundStatus")}
                  items={["REQUESTED", "APPROVED", "REFUNDED", "REJECTED"].map(
                    (status, index) => ({
                      label: refundLabel(status),
                      value: data.refunds.filter((row) => row.status === status).length,
                      color: CHART_PALETTE[index % CHART_PALETTE.length],
                    })
                  )}
                  centerLabel={t("requests")}
                  centerValue={String(totals.refunds)}
                />
              </Panel>

              <Panel title={t("refundRate")} subtitle={t("subRefundRate")}>
                <MultiLineChart
                  ariaLabel={t("refundRate")}
                  series={[{ key: "rate", label: t("refundRate"), color: CHART_COLORS.rose }]}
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
                    <p className="mt-1 font-semibold">{t("pendingRefundCount", { count: totals.pendingRefunds })}</p>
                  </div>
                </div>
              </Panel>
            </div>

            <Panel title={t("refundReport")} subtitle={t("subRefundReport")}>
              <ReportTable
                headers={[t("order"), t("product"), t("reason"), t("amount"), t("status"), t("date")]}
                align={["left", "left", "left", "right", "right", "right"]}
                empty={t("noRefundRange")}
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
                    label={refundLabel(row.status)}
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
          {t("reportNote", { shop: profile.shop.name })}
        </p>
      </div>
    </>
  );
}
