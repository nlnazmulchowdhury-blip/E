import { prisma } from "@/lib/prisma";

export type AnalyticsRange = "today" | "7d" | "30d" | "12m";

export const ANALYTICS_RANGES: {
  value: AnalyticsRange;
  label: string;
  description: string;
}[] = [
  { value: "today", label: "Today", description: "আজকের হিসাব" },
  { value: "7d", label: "7 Days", description: "গত ৭ দিন" },
  { value: "30d", label: "30 Days", description: "গত ৩০ দিন" },
  { value: "12m", label: "12 Months", description: "গত ১২ মাস" },
];

export function parseAnalyticsRange(value?: string): AnalyticsRange {
  return ANALYTICS_RANGES.some((r) => r.value === value) ? (value as AnalyticsRange) : "30d";
}

export type AnalyticsPoint = {
  label: string;
  sales: number;
  gross: number;
  orders: number;
  pending: number;
  processing: number;
  delivered: number;
};

export type BestSellingProduct = {
  productId: string;
  title: string;
  imageUrl: string | null;
  price: number;
  quantity: number;
  revenue: number;
  inStock: boolean;
};

export type CategorySale = {
  name: string;
  revenue: number;
  quantity: number;
  share: number;
};

export type OrderStatusBreakdown = {
  pending: number;
  processing: number;
  delivered: number;
  cancelled: number;
};

export type SellerAnalytics = {
  range: AnalyticsRange;
  rangeLabel: string;
  periodLabel: string;
  grossSales: number;
  netSales: number;
  deductions: number;
  totalSales: number;
  deliveredRevenue: number;
  pendingRevenue: number;
  averageOrderValue: number;
  dailyAverage: number;
  totalOrders: number;
  deliveredOrders: number;
  productsSold: number;
  customers: number;
  ordersPerCustomer: number;
  conversionRate: number;
  orderStatus: OrderStatusBreakdown;
  series: AnalyticsPoint[];
  bestProducts: BestSellingProduct[];
  categories: CategorySale[];
};

const BD_OFFSET_MS = 6 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

function bdNowParts() {
  const now = new Date(Date.now() + BD_OFFSET_MS);
  return {
    year: now.getUTCFullYear(),
    month: now.getUTCMonth(),
    day: now.getUTCDate(),
  };
}

function bdStartOfDay(year: number, month: number, day: number) {
  return new Date(Date.UTC(year, month, day) - BD_OFFSET_MS);
}

function addDays(date: Date, days: number) {
  return new Date(date.getTime() + days * DAY_MS);
}

function addHours(date: Date, hours: number) {
  return new Date(date.getTime() + hours * 60 * 60 * 1000);
}

function bdFormat(date: Date, options: Intl.DateTimeFormatOptions, locale = "bn-BD") {
  return new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" }).format(
    new Date(date.getTime() + BD_OFFSET_MS)
  );
}

type Bucket = { start: Date; end: Date; label: string };

function buildBuckets(range: AnalyticsRange): Bucket[] {
  const now = bdNowParts();
  const todayStart = bdStartOfDay(now.year, now.month, now.day);

  if (range === "today") {
    return Array.from({ length: 6 }, (_, i) => {
      const hour = i * 4;
      const label =
        hour === 0 ? "12am" : hour < 12 ? `${hour}am` : hour === 12 ? "12pm" : `${hour - 12}pm`;
      return { start: addHours(todayStart, hour), end: addHours(todayStart, hour + 4), label };
    });
  }

  if (range === "7d" || range === "30d") {
    const days = range === "7d" ? 7 : 30;
    const start = addDays(todayStart, -(days - 1));
    return Array.from({ length: days }, (_, i) => {
      const dayStart = addDays(start, i);
      return {
        start: dayStart,
        end: addDays(dayStart, 1),
        label: bdFormat(dayStart, { day: "numeric", month: "short" }),
      };
    });
  }

  return Array.from({ length: 12 }, (_, i) => {
    const start = new Date(Date.UTC(now.year, now.month - 11 + i, 1) - BD_OFFSET_MS);
    const end = new Date(Date.UTC(now.year, now.month - 11 + i + 1, 1) - BD_OFFSET_MS);
    return { start, end, label: bdFormat(start, { month: "short", year: "2-digit" }) };
  });
}

function bucketIndex(date: Date, buckets: Bucket[]) {
  for (let i = 0; i < buckets.length; i++) {
    if (date >= buckets[i].start && date < buckets[i].end) return i;
  }
  return -1;
}

function isSalesOrder(status: string) {
  return !["CANCELLED", "REFUNDED", "RETURNED"].includes(status);
}

function isOrderPending(status: string) {
  return status === "PENDING" || status === "CONFIRMED";
}

function isOrderProcessing(status: string) {
  return status === "PROCESSING" || status === "PACKED" || status === "SHIPPED";
}

export async function getSellerAnalytics(
  sellerId: string,
  range: AnalyticsRange
): Promise<SellerAnalytics> {
  const buckets = buildBuckets(range);
  const start = buckets[0].start;
  const end = buckets[buckets.length - 1].end;

  const orders = await prisma.order.findMany({
    where: {
      sellerId,
      parentId: { not: null },
      createdAt: { gte: start, lt: end },
    },
    include: {
      items: {
        include: {
          product: {
            include: {
              category: true,
              images: { orderBy: { position: "asc" }, take: 1 },
              inventory: true,
            },
          },
        },
      },
    },
  });

  const refunds = await prisma.returnRequest.findMany({
    where: {
      order: { sellerId, parentId: { not: null } },
      status: "REFUNDED",
      createdAt: { gte: start, lt: end },
    },
    select: { refundAmount: true },
  });

  const series: AnalyticsPoint[] = buckets.map((bucket) => ({
    label: bucket.label,
    sales: 0,
    gross: 0,
    orders: 0,
    pending: 0,
    processing: 0,
    delivered: 0,
  }));

  const productMap = new Map<string, BestSellingProduct>();
  const categoryMap = new Map<string, { revenue: number; quantity: number }>();
  const customerIds = new Set<string>();
  const orderStatus: OrderStatusBreakdown = {
    pending: 0,
    processing: 0,
    delivered: 0,
    cancelled: 0,
  };

  let grossSales = 0;
  let netSales = 0;
  let deliveredRevenue = 0;
  let deliveredOrders = 0;
  let productsSold = 0;

  for (const order of orders) {
    const index = bucketIndex(order.createdAt, buckets);
    const subtotal = Number(order.subtotal);
    const salesOrder = isSalesOrder(order.status);

    grossSales += subtotal;
    if (index >= 0) series[index].gross += subtotal;

    if (index >= 0) series[index].orders += 1;

    if (isOrderPending(order.status)) {
      orderStatus.pending += 1;
      if (index >= 0) series[index].pending += 1;
    } else if (isOrderProcessing(order.status)) {
      orderStatus.processing += 1;
      if (index >= 0) series[index].processing += 1;
    } else if (order.status === "DELIVERED") {
      orderStatus.delivered += 1;
      if (index >= 0) series[index].delivered += 1;
    } else {
      orderStatus.cancelled += 1;
    }

    if (salesOrder) {
      netSales += subtotal;
      customerIds.add(order.userId);
      if (index >= 0) series[index].sales += subtotal;
    }

    if (order.status === "DELIVERED") {
      deliveredRevenue += subtotal;
      deliveredOrders += 1;
    }

    if (!salesOrder) continue;

    for (const item of order.items) {
      const quantity = item.quantity;
      const revenue = Number(item.price) * quantity;
      productsSold += quantity;

      const existing = productMap.get(item.productId);
      if (existing) {
        existing.quantity += quantity;
        existing.revenue += revenue;
      } else {
        productMap.set(item.productId, {
          productId: item.productId,
          title: item.title,
          imageUrl: item.product.images[0]?.url ?? null,
          price: Number(item.price),
          quantity,
          revenue,
          inStock: item.product.inventory.some((row) => row.stock > 0),
        });
      }

      const categoryName = item.product.category.name;
      const category = categoryMap.get(categoryName);
      if (category) {
        category.revenue += revenue;
        category.quantity += quantity;
      } else {
        categoryMap.set(categoryName, { revenue, quantity });
      }
    }
  }

  const refundTotal = refunds.reduce((sum, row) => sum + Number(row.refundAmount ?? 0), 0);

  // কার্ডে লেখা আছে "রিফান্ড বাদে", কিন্তু আগে রিফান্ডের টাকা netSales থেকে বাদ যেত না —
  // ডেলিভারড অর্ডারের রিফান্ড হলে বিক্রি পুরোপুরি দেখাত। এখন সত্যিই বাদ যায়
  netSales = Math.max(0, netSales - refundTotal);

  const bestProducts = [...productMap.values()]
    .sort((a, b) => b.quantity - a.quantity || b.revenue - a.revenue)
    .slice(0, 10);

  const categories: CategorySale[] = [...categoryMap.entries()]
    .map(([name, value]) => ({
      name,
      revenue: value.revenue,
      quantity: value.quantity,
      share: netSales > 0 ? (value.revenue / netSales) * 100 : 0,
    }))
    .sort((a, b) => b.revenue - a.revenue);

  const salesOrderCount = orders.filter((order) => isSalesOrder(order.status)).length;
  const customers = customerIds.size;
  const rangeOption = ANALYTICS_RANGES.find((r) => r.value === range)!;
  const periodLabel =
    range === "today"
      ? bdFormat(start, { dateStyle: "long" })
      : `${bdFormat(start, { dateStyle: "medium" })} — ${bdFormat(
          new Date(end.getTime() - 1),
          { dateStyle: "medium" }
        )}`;

  return {
    range,
    rangeLabel: rangeOption.description,
    periodLabel,
    grossSales,
    netSales,
    deductions: refundTotal,
    totalSales: netSales,
    deliveredRevenue,
    pendingRevenue: Math.max(0, netSales - deliveredRevenue),
    averageOrderValue: salesOrderCount > 0 ? netSales / salesOrderCount : 0,
    dailyAverage: netSales / (range === "12m" ? 365 : range === "30d" ? 30 : range === "7d" ? 7 : 1),
    totalOrders: orders.length,
    deliveredOrders,
    productsSold,
    customers,
    ordersPerCustomer: customers > 0 ? salesOrderCount / customers : 0,
    conversionRate: orders.length > 0 ? (deliveredOrders / orders.length) * 100 : 0,
    orderStatus,
    series,
    bestProducts,
    categories,
  };
}
