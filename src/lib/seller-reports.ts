import { prisma } from "@/lib/prisma";

export type ReportType =
  | "sales"
  | "orders"
  | "products"
  | "profit-loss"
  | "commission"
  | "inventory"
  | "refunds";

export const REPORT_TYPES: { value: ReportType; label: string; description: string }[] = [
  { value: "sales", label: "Sales Report", description: "বিক্রি, আয় ও খরচের সারসংক্ষেপ" },
  { value: "orders", label: "Order Report", description: "অর্ডার ও ডেলিভারি অবস্থা" },
  { value: "products", label: "Product Report", description: "পণ্যভিত্তিক বিক্রি ও স্টক" },
  { value: "profit-loss", label: "Profit & Loss Report", description: "লাভ-ক্ষতির হিসাব" },
  { value: "commission", label: "Commission Report", description: "প্ল্যাটফর্ম কমিশনের হিসাব" },
  { value: "inventory", label: "Inventory Report", description: "স্টক, মূল্য ও টার্নওভার" },
  { value: "refunds", label: "Refund Report", description: "রিফান্ড ও রিটার্ন" },
];

export function parseReportType(value?: string): ReportType {
  return REPORT_TYPES.some((item) => item.value === value) ? (value as ReportType) : "sales";
}

export type ReportPeriod = "week" | "month" | "year";

export const REPORT_PERIODS: { value: ReportPeriod; label: string }[] = [
  { value: "week", label: "Weekly" },
  { value: "month", label: "Monthly" },
  { value: "year", label: "Yearly" },
];

export function parseReportPeriod(value?: string): ReportPeriod {
  return REPORT_PERIODS.some((item) => item.value === value) ? (value as ReportPeriod) : "month";
}

export function parseReportPage(value?: string) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return 0;
  return Math.min(0, Math.max(-36, Math.trunc(parsed)));
}

export type ReportSeriesPoint = {
  label: string;
  sales: number;
  purchases: number;
  refunds: number;
  commission: number;
  profit: number;
  orders: number;
  delivered: number;
  cancelled: number;
};

export type TopProduct = {
  productId: string;
  title: string;
  sku: string | null;
  quantity: number;
  revenue: number;
  cost: number;
  profit: number;
  stock: number;
};

export type CategoryShare = {
  name: string;
  revenue: number;
  quantity: number;
  share: number;
};

export type OrderStatusRow = {
  status: string;
  label: string;
  count: number;
  amount: number;
};

export type StockRow = {
  productId: string;
  title: string;
  sku: string | null;
  stock: number;
  price: number;
  value: number;
  status: "CRITICAL" | "LOW" | "MEDIUM" | "GOOD";
};

export type RefundSummary = {
  id: string;
  orderNumber: string;
  title: string;
  reason: string;
  amount: number;
  status: string;
  createdAt: Date;
};

export type CommissionSummary = {
  id: string;
  orderNumber: string;
  title: string;
  rate: number;
  amount: number;
  status: string;
  createdAt: Date;
};

export type SellerReports = {
  report: ReportType;
  period: ReportPeriod;
  page: number;
  periodLabel: string;
  rangeLabel: string;
  changeNote: string;
  series: ReportSeriesPoint[];
  totals: {
    sales: number;
    purchases: number;
    refunds: number;
    refundAmount: number;
    pendingRefunds: number;
    commission: number;
    paidCommission: number;
    pendingCommission: number;
    profit: number;
    profitMargin: number;
    netEarnings: number;
    orders: number;
    deliveredOrders: number;
    pendingOrders: number;
    cancelledOrders: number;
    averageOrderValue: number;
    conversionRate: number;
    commissionRate: number;
    refundRate: number;
    unitsSold: number;
    productCount: number;
    stockValue: number;
    stockUnits: number;
    lowStockCount: number;
    outOfStockCount: number;
    customers: number;
    stockStatusCounts: Record<StockRow["status"], number>;
  };
  previous: { sales: number; orders: number; profit: number; refunds: number };
  topProducts: TopProduct[];
  categories: CategoryShare[];
  statuses: OrderStatusRow[];
  stockRows: StockRow[];
  refunds: RefundSummary[];
  commissions: CommissionSummary[];
};

const BD_OFFSET_MS = 6 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

const ORDER_STATUS_LABELS: Record<string, string> = {
  PENDING: "পেন্ডিং",
  CONFIRMED: "কনফার্মড",
  PROCESSING: "প্রসেসিং",
  PACKED: "প্যাকড",
  SHIPPED: "শিপড",
  DELIVERED: "ডেলিভারড",
  CANCELLED: "বাতিল",
  RETURNED: "রিটার্নড",
  REFUNDED: "রিফান্ডেড",
};

function bdNowParts() {
  const now = new Date(Date.now() + BD_OFFSET_MS);
  return { year: now.getUTCFullYear(), month: now.getUTCMonth(), day: now.getUTCDate() };
}

function bdStartOfDay(year: number, month: number, day: number) {
  return new Date(Date.UTC(year, month, day) - BD_OFFSET_MS);
}

function addDays(date: Date, days: number) {
  return new Date(date.getTime() + days * DAY_MS);
}

function formatLabel(date: Date, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat("en-GB", { ...options, timeZone: "UTC" }).format(
    new Date(date.getTime() + BD_OFFSET_MS)
  );
}

type Bucket = { start: Date; end: Date; label: string };

function buildBuckets(period: ReportPeriod, page: number): Bucket[] {
  const now = bdNowParts();

  if (period === "week") {
    const today = bdStartOfDay(now.year, now.month, now.day);
    const lastDay = addDays(today, page * 7);
    const firstDay = addDays(lastDay, -6);
    return Array.from({ length: 7 }, (_, index) => {
      const start = addDays(firstDay, index);
      return {
        start,
        end: addDays(start, 1),
        label: formatLabel(start, { day: "numeric", month: "short" }),
      };
    });
  }

  if (period === "month") {
    const endMonth = now.month + page;
    return Array.from({ length: 12 }, (_, index) => {
      const offset = endMonth - 11 + index;
      const start = new Date(Date.UTC(now.year, offset, 1) - BD_OFFSET_MS);
      const end = new Date(Date.UTC(now.year, offset + 1, 1) - BD_OFFSET_MS);
      return { start, end, label: formatLabel(start, { month: "short", year: "2-digit" }) };
    });
  }

  const endYear = now.year + page;
  return Array.from({ length: 5 }, (_, index) => {
    const year = endYear - 4 + index;
    return {
      start: new Date(Date.UTC(year, 0, 1) - BD_OFFSET_MS),
      end: new Date(Date.UTC(year + 1, 0, 1) - BD_OFFSET_MS),
      label: String(year),
    };
  });
}

function bucketIndex(date: Date, buckets: Bucket[]) {
  for (let index = 0; index < buckets.length; index++) {
    if (date >= buckets[index].start && date < buckets[index].end) return index;
  }
  return -1;
}

function stockStatus(stock: number): StockRow["status"] {
  if (stock <= 0) return "CRITICAL";
  if (stock <= 5) return "LOW";
  if (stock <= 20) return "MEDIUM";
  return "GOOD";
}

function percentChange(current: number, previous: number) {
  if (previous <= 0) return current > 0 ? null : 0;
  return ((current - previous) / previous) * 100;
}

export async function getSellerReports(
  sellerId: string,
  report: ReportType,
  period: ReportPeriod,
  page: number
): Promise<SellerReports> {
  const buckets = buildBuckets(period, page);
  const start = buckets[0].start;
  const end = buckets[buckets.length - 1].end;
  const windowMs = end.getTime() - start.getTime();
  const prevStart = new Date(start.getTime() - windowMs);

  const [orders, commissions, refunds, products] = await Promise.all([
    prisma.order.findMany({
      where: {
        sellerId,
        parentId: { not: null },
        createdAt: { gte: prevStart, lt: end },
      },
      include: {
        items: {
          include: {
            product: {
              select: {
                costPrice: true,
                sku: true,
                category: { select: { name: true } },
              },
            },
          },
        },
      },
    }),
    prisma.commission.findMany({
      where: { sellerId, createdAt: { gte: start, lt: end } },
      include: {
        orderItem: { select: { title: true } },
        order: { select: { orderNumber: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.returnRequest.findMany({
      where: { orderItem: { sellerId }, createdAt: { gte: start, lt: end } },
      include: {
        orderItem: { select: { title: true, price: true, quantity: true } },
        order: { select: { orderNumber: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.product.findMany({
      where: { sellerId, deletedAt: null },
      select: {
        id: true,
        title: true,
        sku: true,
        price: true,
        costPrice: true,
        inventory: { select: { stock: true } },
        category: { select: { name: true } },
      },
    }),
  ]);

  const series: ReportSeriesPoint[] = buckets.map((bucket) => ({
    label: bucket.label,
    sales: 0,
    purchases: 0,
    refunds: 0,
    commission: 0,
    profit: 0,
    orders: 0,
    delivered: 0,
    cancelled: 0,
  }));

  const productStock = new Map<string, number>();
  const productRows: StockRow[] = [];
  let stockValue = 0;
  let stockUnits = 0;
  let lowStockCount = 0;
  let outOfStockCount = 0;
  const stockStatusCounts: Record<StockRow["status"], number> = {
    CRITICAL: 0,
    LOW: 0,
    MEDIUM: 0,
    GOOD: 0,
  };

  for (const product of products) {
    const stock = product.inventory.reduce((sum, row) => sum + row.stock, 0);
    const price = Number(product.price);
    const unitCost = product.costPrice ? Number(product.costPrice) : price * 0.65;
    productStock.set(product.id, stock);
    stockUnits += stock;
    stockValue += stock * unitCost;
    const status = stockStatus(stock);
    stockStatusCounts[status] += 1;
    if (status === "CRITICAL") outOfStockCount += 1;
    if (status === "LOW") lowStockCount += 1;
    productRows.push({
      productId: product.id,
      title: product.title,
      sku: product.sku,
      stock,
      price,
      value: stock * unitCost,
      status,
    });
  }

  const productMap = new Map<string, TopProduct>();
  const categoryMap = new Map<string, { revenue: number; quantity: number }>();
  const statusMap = new Map<string, { count: number; amount: number }>();
  const customerIds = new Set<string>();

  let totalSales = 0;
  let totalPurchases = 0;
  let totalOrders = 0;
  let deliveredOrders = 0;
  let cancelledOrders = 0;
  let unitsSold = 0;
  let previousSales = 0;
  let previousOrders = 0;

  for (const order of orders) {
    const subtotal = Number(order.subtotal);
    const index = bucketIndex(order.createdAt, buckets);
    const cancelled = ["CANCELLED", "REFUNDED", "RETURNED"].includes(order.status);

    if (index < 0) {
      previousOrders += 1;
      if (!cancelled) previousSales += subtotal;
      continue;
    }

    series[index].orders += 1;
    totalOrders += 1;

    const statusEntry = statusMap.get(order.status) ?? { count: 0, amount: 0 };
    statusEntry.count += 1;
    statusEntry.amount += subtotal;
    statusMap.set(order.status, statusEntry);

    if (order.status === "DELIVERED") {
      deliveredOrders += 1;
      series[index].delivered += 1;
    }
    if (cancelled) {
      cancelledOrders += 1;
      series[index].cancelled += 1;
      continue;
    }

    totalSales += subtotal;
    series[index].sales += subtotal;
    customerIds.add(order.userId);

    for (const item of order.items) {
      const quantity = item.quantity;
      const revenue = Number(item.price) * quantity;
      const unitCost = item.product.costPrice
        ? Number(item.product.costPrice)
        : Number(item.price) * 0.65;
      const cost = unitCost * quantity;

      unitsSold += quantity;
      totalPurchases += cost;
      series[index].purchases += cost;

      const existing = productMap.get(item.productId);
      if (existing) {
        existing.quantity += quantity;
        existing.revenue += revenue;
        existing.cost += cost;
        existing.profit += revenue - cost;
      } else {
        productMap.set(item.productId, {
          productId: item.productId,
          title: item.title,
          sku: item.product.sku,
          quantity,
          revenue,
          cost,
          profit: revenue - cost,
          stock: productStock.get(item.productId) ?? 0,
        });
      }

      const categoryName = item.product.category.name;
      const category = categoryMap.get(categoryName) ?? { revenue: 0, quantity: 0 };
      category.revenue += revenue;
      category.quantity += quantity;
      categoryMap.set(categoryName, category);
    }
  }

  let commissionTotal = 0;
  let commissionPaid = 0;
  let commissionPending = 0;

  for (const commission of commissions) {
    const amount = Number(commission.amount);
    commissionTotal += amount;
    if (commission.status === "PAID") commissionPaid += amount;
    else commissionPending += amount;
    const index = bucketIndex(commission.createdAt, buckets);
    if (index >= 0) series[index].commission += amount;
  }

  const refundRows: RefundSummary[] = [];
  let refundAmount = 0;
  let pendingRefunds = 0;

  for (const refund of refunds) {
    const fallback = Number(refund.orderItem.price) * refund.orderItem.quantity;
    const amount = Number(refund.refundAmount ?? fallback);
    if (refund.status === "REFUNDED") {
      refundAmount += amount;
      const index = bucketIndex(refund.createdAt, buckets);
      if (index >= 0) series[index].refunds += amount;
    }
    if (refund.status === "REQUESTED" || refund.status === "APPROVED") pendingRefunds += 1;

    refundRows.push({
      id: refund.id,
      orderNumber: refund.order.orderNumber,
      title: refund.orderItem.title,
      reason: refund.reason,
      amount,
      status: refund.status,
      createdAt: refund.createdAt,
    });
  }

  for (const point of series) {
    point.profit = point.sales - point.purchases - point.commission - point.refunds;
  }

  const profit = totalSales - totalPurchases - commissionTotal - refundAmount;

  const topProducts = [...productMap.values()]
    .sort((a, b) => b.revenue - a.revenue || b.quantity - a.quantity)
    .slice(0, 12);

  const categories: CategoryShare[] = [...categoryMap.entries()]
    .map(([name, value]) => ({
      name,
      revenue: value.revenue,
      quantity: value.quantity,
      share: totalSales > 0 ? (value.revenue / totalSales) * 100 : 0,
    }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 6);

  const statuses: OrderStatusRow[] = [...statusMap.entries()]
    .map(([status, value]) => ({
      status,
      label: ORDER_STATUS_LABELS[status] ?? status,
      count: value.count,
      amount: value.amount,
    }))
    .sort((a, b) => b.count - a.count);

  const pendingOrders = statuses
    .filter((row) => ["PENDING", "CONFIRMED", "PROCESSING", "PACKED", "SHIPPED"].includes(row.status))
    .reduce((sum, row) => sum + row.count, 0);

  const periodLabel =
    period === "week"
      ? `${formatLabel(start, { dateStyle: "medium" })} — ${formatLabel(
          new Date(end.getTime() - 1),
          { dateStyle: "medium" }
        )}`
      : period === "month"
        ? formatLabel(new Date(end.getTime() - DAY_MS), { month: "long", year: "numeric" })
        : `${formatLabel(start, { year: "numeric" })} — ${formatLabel(
            new Date(end.getTime() - DAY_MS),
            { year: "numeric" }
          )}`;

  const changeNote =
    page === 0
      ? period === "week"
        ? "এই সপ্তাহে"
        : period === "month"
          ? "এই মাসে"
          : "এই বছরে"
      : "নির্বাচিত সময়ে";

  const previousRefunds = 0;

  return {
    report,
    period,
    page,
    periodLabel,
    rangeLabel: `${periodLabel} • ${REPORT_PERIODS.find((item) => item.value === period)!.label}`,
    changeNote,
    series,
    totals: {
      sales: totalSales,
      purchases: totalPurchases,
      refunds: refunds.length,
      refundAmount,
      pendingRefunds,
      commission: commissionTotal,
      paidCommission: commissionPaid,
      pendingCommission: commissionPending,
      profit,
      profitMargin: totalSales > 0 ? (profit / totalSales) * 100 : 0,
      netEarnings: totalSales - commissionTotal - refundAmount,
      orders: totalOrders,
      deliveredOrders,
      pendingOrders,
      cancelledOrders,
      averageOrderValue: totalOrders > 0 ? totalSales / Math.max(1, totalOrders - cancelledOrders) : 0,
      conversionRate: totalOrders > 0 ? (deliveredOrders / totalOrders) * 100 : 0,
      commissionRate: totalSales > 0 ? (commissionTotal / totalSales) * 100 : 0,
      refundRate: totalSales > 0 ? (refundAmount / totalSales) * 100 : 0,
      unitsSold,
      productCount: products.length,
      stockValue,
      stockUnits,
      lowStockCount,
      outOfStockCount,
      customers: customerIds.size,
      stockStatusCounts,
    },
    previous: {
      sales: previousSales,
      orders: previousOrders,
      profit: previousSales,
      refunds: previousRefunds,
    },
    topProducts,
    categories,
    statuses,
    stockRows: productRows.sort((a, b) => a.stock - b.stock),
    refunds: refundRows.slice(0, 12),
    commissions: commissions.slice(0, 12).map((commission) => ({
      id: commission.id,
      orderNumber: commission.order.orderNumber,
      title: commission.orderItem.title,
      rate: Number(commission.rate),
      amount: Number(commission.amount),
      status: commission.status,
      createdAt: commission.createdAt,
    })),
  };
}

export function reportChange(current: number, previous: number) {
  return percentChange(current, previous);
}
