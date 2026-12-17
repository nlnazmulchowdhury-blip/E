import { prisma } from "@/lib/prisma";

export type AnalyticsRange = "today" | "7d" | "30d" | "90d" | "12w" | "12m" | "5y" | "custom";

export type AnalyticsGranularity = "daily" | "weekly" | "monthly" | "yearly";

export const ANALYTICS_GRANULARITIES: { value: AnalyticsGranularity }[] = [
  { value: "daily" },
  { value: "weekly" },
  { value: "monthly" },
  { value: "yearly" },
];

/** রেঞ্জ অনুযায়ী ডিফল্ট বাকেট: ছোট রেঞ্জে দৈনিক, বড় রেঞ্জে সাপ্তাহিক/মাসিক/বার্ষিক */
export function defaultGranularity(range: AnalyticsRange): AnalyticsGranularity {
  if (range === "12w") return "weekly";
  if (range === "12m") return "monthly";
  if (range === "5y") return "yearly";
  return "daily";
}

export function parseAnalyticsGranularity(value: string | undefined, range: AnalyticsRange): AnalyticsGranularity {
  return ANALYTICS_GRANULARITIES.some((g) => g.value === value)
    ? (value as AnalyticsGranularity)
    : defaultGranularity(range);
}

export const ANALYTICS_RANGES: { value: AnalyticsRange }[] = [
  { value: "today" },
  { value: "7d" },
  { value: "30d" },
  { value: "90d" },
  { value: "12w" },
  { value: "12m" },
  { value: "5y" },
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
  cancelled: number;
};

export type CancellationDetail = {
  orderId: string;
  orderNumber: string;
  createdAt: Date;
  status: string;
  cancelledBy: string;
  reason: string;
  amount: number;
  paymentMethod: string | null;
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

export type OrderStatusFull = {
  pending: number;
  processing: number;
  shipped: number;
  delivered: number;
  cancelled: number;
  returned: number;
};

export type SellerAnalytics = {
  range: AnalyticsRange;
  granularity: AnalyticsGranularity;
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
  orderStatusBreakdown: OrderStatusFull;
  prevGrossSales: number;
  prevNetSales: number;
  prevOrders: number;
  prevDeliveredOrders: number;
  prevCustomers: number;
  prevAOV: number;
  newCustomers: number;
  returningCustomers: number;
  customerGrowth: number;
  retention: number;
  previousSales: number[];
  // Revenue analytics
  grossRevenue: number;
  netRevenue: number;
  platformCommission: number;
  sellerEarnings: number;
  refundAmount: number;
  deliveryCharges: number;
  // Earnings / wallet analytics
  netEarnings: number;
  prevEarnings: number;
  withdrawableBalance: number;
  pendingWithdrawals: number;
  prevProductsSold: number;
  orderCompletionRate: number;
  repeatCustomers: number;
  repeatPurchaseRate: number;
  revenueProducts: BestSellingProduct[];
  lowProducts: BestSellingProduct[];
  courierDelivery: { partner: string; total: number; delivered: number; successRate: number }[];
  // Seller analytics
  totalSellers: number;
  activeSellers: number;
  pendingApprovals: number;
  topShopName: string;
  // Delivery analytics
  deliveryTotal: number;
  deliverySuccess: number;
  deliveryFailed: number;
  deliveryRto: number;
  deliverySuccessRate: number;
  courierPerformance: { partner: string; count: number }[];
  // Refund & return analytics
  returnTotal: number;
  returnApproved: number;
  returnRejected: number;
  returnPending: number;
  returnRefundAmount: number;
  series: AnalyticsPoint[];
  bestProducts: BestSellingProduct[];
  categories: CategorySale[];
  cancellations: CancellationDetail[];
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

function buildBuckets(range: AnalyticsRange, locale = "bn-BD"): Bucket[] {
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

  if (range === "7d" || range === "30d" || range === "90d") {
    const days = range === "7d" ? 7 : range === "90d" ? 90 : 30;
    const start = addDays(todayStart, -(days - 1));
    return Array.from({ length: days }, (_, i) => {
      const dayStart = addDays(start, i);
      return {
        start: dayStart,
        end: addDays(dayStart, 1),
        label: bdFormat(dayStart, { day: "numeric", month: "short" }, locale),
      };
    });
  }

  if (range === "12w") {
    const start = addDays(todayStart, -(12 * 7 - 1));
    return Array.from({ length: 12 }, (_, i) => {
      const weekStart = addDays(start, i * 7);
      return {
        start: weekStart,
        end: addDays(weekStart, 7),
        label: bdFormat(weekStart, { day: "numeric", month: "short" }, locale),
      };
    });
  }

  if (range === "5y") {
    return Array.from({ length: 5 }, (_, i) => {
      const year = now.year - 4 + i;
      const start = new Date(Date.UTC(year, 0, 1) - BD_OFFSET_MS);
      const end = new Date(Date.UTC(year + 1, 0, 1) - BD_OFFSET_MS);
      return { start, end, label: String(year) };
    });
  }

  return Array.from({ length: 12 }, (_, i) => {
    const start = new Date(Date.UTC(now.year, now.month - 11 + i, 1) - BD_OFFSET_MS);
    const end = new Date(Date.UTC(now.year, now.month - 11 + i + 1, 1) - BD_OFFSET_MS);
    return { start, end, label: bdFormat(start, { month: "short", year: "2-digit" }, locale) };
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

function parseYmd(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return { year, month: month - 1, day };
}

function buildCustomBuckets(from: string, to: string, locale = "bn-BD"): Bucket[] {
  const fp = parseYmd(from);
  const tp = parseYmd(to);
  const start = bdStartOfDay(fp.year, fp.month, fp.day);
  const endExclusive = addDays(bdStartOfDay(tp.year, tp.month, tp.day), 1);
  const dayCount = Math.max(1, Math.ceil((endExclusive.getTime() - start.getTime()) / DAY_MS));
  const buckets: Bucket[] = [];

  if (dayCount <= 31) {
    for (let i = 0; i < dayCount; i++) {
      const dayStart = addDays(start, i);
      buckets.push({
        start: dayStart,
        end: addDays(dayStart, 1),
        label: bdFormat(dayStart, { day: "numeric", month: "short" }, locale),
      });
    }
  } else if (dayCount <= 120) {
    const total = Math.ceil(dayCount / 7);
    for (let i = 0; i < total; i++) {
      const dayStart = addDays(start, i * 7);
      const bucketEnd = addDays(dayStart, 7);
      buckets.push({
        start: dayStart,
        end: bucketEnd > endExclusive ? endExclusive : bucketEnd,
        label: bdFormat(dayStart, { day: "numeric", month: "short" }, locale),
      });
    }
    if (buckets.length) buckets[buckets.length - 1].end = endExclusive;
  } else {
    let year = fp.year;
    let month = fp.month;
    while (true) {
      const bucketStart = bdStartOfDay(year, month, 1);
      if (bucketStart >= endExclusive) break;
      let nextYear = year;
      let nextMonth = month + 1;
      if (nextMonth > 11) {
        nextMonth = 0;
        nextYear += 1;
      }
      const bucketEnd = bdStartOfDay(nextYear, nextMonth, 1);
      const actualEnd = bucketEnd > endExclusive ? endExclusive : bucketEnd;
      buckets.push({
        start: bucketStart,
        end: actualEnd,
        label: bdFormat(bucketStart, { month: "short", year: "2-digit" }, locale),
      });
      year = nextYear;
      month = nextMonth;
      if (bucketStart >= endExclusive) break;
    }
  }

  if (buckets.length === 0) {
    buckets.push({ start, end: endExclusive, label: bdFormat(start, { day: "numeric", month: "short" }, locale) });
  }
  return buckets;
}

function buildGranularityBuckets(
  start: Date,
  end: Date,
  granularity: AnalyticsGranularity,
  locale: string,
  fallback: Bucket[]
): Bucket[] {
  if (granularity === "daily") {
    // এক দিনের কম সময় (Today) — আগের ৪ ঘণ্টার বাকেটই রাখা হয়
    const spanDays = Math.ceil((end.getTime() - start.getTime()) / DAY_MS);
    if (spanDays <= 1) return fallback;
    const buckets: Bucket[] = [];
    let cursor = start;
    while (cursor < end) {
      const next = addDays(cursor, 1);
      buckets.push({
        start: cursor,
        end: next > end ? end : next,
        label: bdFormat(cursor, { day: "numeric", month: "short" }, locale),
      });
      cursor = next;
    }
    return buckets.length ? buckets : fallback;
  }

  if (granularity === "weekly") {
    const buckets: Bucket[] = [];
    let cursor = start;
    while (cursor < end) {
      const next = addDays(cursor, 7);
      buckets.push({
        start: cursor,
        end: next > end ? end : next,
        label: bdFormat(cursor, { day: "numeric", month: "short" }, locale),
      });
      cursor = next;
    }
    return buckets.length ? buckets : fallback;
  }

  if (granularity === "monthly") {
    const s = new Date(start.getTime() + BD_OFFSET_MS);
    let year = s.getUTCFullYear();
    let month = s.getUTCMonth();
    const buckets: Bucket[] = [];
    while (true) {
      const bucketStart = bdStartOfDay(year, month, 1);
      if (bucketStart >= end) break;
      let nextYear = year;
      let nextMonth = month + 1;
      if (nextMonth > 11) {
        nextMonth = 0;
        nextYear += 1;
      }
      const bucketEnd = bdStartOfDay(nextYear, nextMonth, 1);
      buckets.push({
        start: bucketStart,
        end: bucketEnd > end ? end : bucketEnd,
        label: bdFormat(bucketStart, { month: "short", year: "2-digit" }, locale),
      });
      year = nextYear;
      month = nextMonth;
    }
    return buckets.length ? buckets : fallback;
  }

  // yearly
  const s = new Date(start.getTime() + BD_OFFSET_MS);
  const firstYear = s.getUTCFullYear();
  const e = new Date(end.getTime() - 1 + BD_OFFSET_MS);
  const lastYear = e.getUTCFullYear();
  const buckets: Bucket[] = [];
  for (let year = firstYear; year <= lastYear; year++) {
    const bucketStart = new Date(Date.UTC(year, 0, 1) - BD_OFFSET_MS);
    const bucketEnd = new Date(Date.UTC(year + 1, 0, 1) - BD_OFFSET_MS);
    buckets.push({
      start: bucketStart < start ? start : bucketStart,
      end: bucketEnd > end ? end : bucketEnd,
      label: String(year),
    });
  }
  return buckets.length ? buckets : fallback;
}

export async function getSellerAnalytics(
  sellerId: string,
  range: AnalyticsRange,
  locale = "bn-BD",
  rangeLabel = "",
  customFrom?: string,
  customTo?: string,
  granularity: AnalyticsGranularity = defaultGranularity(range)
): Promise<SellerAnalytics> {
  const rangeBuckets =
    range === "custom" && customFrom && customTo
      ? buildCustomBuckets(customFrom, customTo, locale)
      : buildBuckets(range, locale);
  const start = rangeBuckets[0].start;
  const end = rangeBuckets[rangeBuckets.length - 1].end;
  const buckets = buildGranularityBuckets(start, end, granularity, locale, rangeBuckets);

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
          returns: true,
        },
      },
      statusHistory: { orderBy: { createdAt: "desc" } },
      payment: true,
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
    cancelled: 0,
  }));

  const productMap = new Map<string, BestSellingProduct>();
  const categoryMap = new Map<string, { revenue: number; quantity: number }>();
  const customerIds = new Set<string>();
  const customerOrderCounts = new Map<string, number>();
  const cancelledOrderRows: typeof orders = [];
  const orderStatus: OrderStatusBreakdown = {
    pending: 0,
    processing: 0,
    delivered: 0,
    cancelled: 0,
  };
  const orderStatusBreakdown: OrderStatusFull = {
    pending: 0,
    processing: 0,
    shipped: 0,
    delivered: 0,
    cancelled: 0,
    returned: 0,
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
      orderStatusBreakdown.pending += 1;
      if (index >= 0) series[index].pending += 1;
    } else if (order.status === "PROCESSING" || order.status === "PACKED") {
      orderStatus.processing += 1;
      orderStatusBreakdown.processing += 1;
      if (index >= 0) series[index].processing += 1;
    } else if (order.status === "SHIPPED") {
      orderStatus.processing += 1;
      orderStatusBreakdown.shipped += 1;
      if (index >= 0) series[index].processing += 1;
    } else if (order.status === "DELIVERED") {
      orderStatus.delivered += 1;
      orderStatusBreakdown.delivered += 1;
      if (index >= 0) series[index].delivered += 1;
    } else if (order.status === "RETURNED" || order.status === "REFUNDED") {
      orderStatus.cancelled += 1;
      orderStatusBreakdown.returned += 1;
      if (index >= 0) series[index].cancelled += 1;
      cancelledOrderRows.push(order);
    } else {
      orderStatus.cancelled += 1;
      orderStatusBreakdown.cancelled += 1;
      if (index >= 0) series[index].cancelled += 1;
      cancelledOrderRows.push(order);
    }

    if (salesOrder) {
      netSales += subtotal;
      customerIds.add(order.userId);
      customerOrderCounts.set(order.userId, (customerOrderCounts.get(order.userId) ?? 0) + 1);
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

  const cancellationRoleLabel: Record<string, string> = {
    ADMIN: "অ্যাডমিন",
    SELLER: "সেলার",
    CUSTOMER: "ক্রেতা",
    SYSTEM: "সিস্টেম",
  };

  // সেলার নিজের শপের অর্ডার বাতিল করলে (অ্যাডমিন অ্যাকাউন্ট হলেও) "সেলার" হিসেবে দেখাবে
  const sellerIds = [...new Set(cancelledOrderRows.map((o) => o.sellerId).filter(Boolean))] as string[];
  const sellerProfiles = sellerIds.length
    ? await prisma.sellerProfile.findMany({ where: { id: { in: sellerIds } }, select: { id: true, userId: true } })
    : [];
  const sellerUserIdByProfile = new Map(sellerProfiles.map((sp) => [sp.id, sp.userId]));

  const cancellations: CancellationDetail[] = cancelledOrderRows.map((order) => {
    const hist = order.statusHistory?.find((h) =>
      ["CANCELLED", "REFUNDED", "RETURNED"].includes(h.toStatus)
    );
    const returnReq = order.items.flatMap((i) => (i.returns ? [i.returns] : [])).find(Boolean);
    const reason =
      returnReq?.reason ||
      hist?.note ||
      (order.status === "CANCELLED"
        ? "বাতিল"
        : order.status === "REFUNDED"
          ? "রিফান্ড"
          : "ফেরত");
    const sellerUserId = order.sellerId ? sellerUserIdByProfile.get(order.sellerId) : null;
    let cancelledBy = cancellationRoleLabel[hist?.changedByRole ?? ""] ?? (hist?.changedByRole || "—");
    if (sellerUserId && hist?.changedByUserId === sellerUserId) {
      cancelledBy = "সেলার";
    }
    return {
      orderId: order.id,
      orderNumber: order.orderNumber,
      createdAt: order.createdAt,
      status: order.status,
      cancelledBy,
      reason,
      amount: Number(order.subtotal),
      paymentMethod: order.payment?.method ?? order.paymentMethod ?? null,
    };
  });

  const refundTotal = refunds.reduce((sum, row) => sum + Number(row.refundAmount ?? 0), 0);
  const periodDays = Math.max(
    1,
    Math.round((buckets[buckets.length - 1].end.getTime() - buckets[0].start.getTime()) / DAY_MS)
  );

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

  // ---- previous period comparison ----
  const durationMs = Math.max(1, end.getTime() - start.getTime());
  const prevStart = new Date(start.getTime() - durationMs);
  const prevEnd = start;
  const prevOrders = await prisma.order.findMany({
    where: {
      sellerId,
      parentId: { not: null },
      createdAt: { gte: prevStart, lt: prevEnd },
    },
    select: {
      subtotal: true,
      status: true,
      userId: true,
      createdAt: true,
      items: { select: { quantity: true } },
    },
  });
  let prevGrossSales = 0;
  let prevNetSales = 0;
  let prevDeliveredRevenue = 0;
  let prevDeliveredOrders = 0;
  let prevSalesOrderCount = 0;
  let prevProductsSold = 0;
  const prevCustomerIds = new Set<string>();
  const previousSales = Array.from({ length: buckets.length }, () => 0);
  for (const o of prevOrders) {
    const subtotal = Number(o.subtotal);
    prevGrossSales += subtotal;
    if (isSalesOrder(o.status)) {
      prevNetSales += subtotal;
      prevSalesOrderCount += 1;
      prevCustomerIds.add(o.userId);
      prevProductsSold += o.items.reduce((sum, item) => sum + item.quantity, 0);
    }
    if (o.status === "DELIVERED") {
      prevDeliveredOrders += 1;
      prevDeliveredRevenue += subtotal;
    }
    // আগের সময়ের অর্ডারকে বর্তমান সময়ে সরিয়ে একই বাকেটে বসানো হয়
    const shifted = new Date(o.createdAt.getTime() + durationMs);
    const idx = bucketIndex(shifted, buckets);
    if (idx >= 0) previousSales[idx] += subtotal;
  }
  // new vs returning customers — এই দোকানে আগে অর্ডার আছে কিনা দেখে ঠিক করা হয় (শুধু নিজের sellerId)
  const customerUserIds = [...customerIds];
  const priorCustomerRows = customerUserIds.length
    ? await prisma.order.findMany({
        where: {
          sellerId,
          parentId: { not: null },
          userId: { in: customerUserIds },
          createdAt: { lt: start },
          status: { notIn: ["CANCELLED", "REFUNDED", "RETURNED"] },
        },
        select: { userId: true },
        distinct: ["userId"],
      })
    : [];
  const priorCustomerIds = new Set(priorCustomerRows.map((row) => row.userId));
  const returningCustomers = customerUserIds.filter((id) => priorCustomerIds.has(id)).length;
  const newCustomers = customers - returningCustomers;
  const customerGrowth =
    prevCustomerIds.size === 0
      ? customers > 0
        ? 100
        : 0
      : ((customers - prevCustomerIds.size) / prevCustomerIds.size) * 100;
  const retention = customers > 0 ? (returningCustomers / customers) * 100 : 0;

  // ---- commission / delivery / return analytics (seller scope) ----
  const [
    sellerProfileRow,
    commissionAgg,
    prevCommissionAgg,
    prevRefundAgg,
    shipmentStatusGroups,
    courierGroups,
    courierStatusGroups,
    returnRows,
    pendingWithdrawalRows,
    sellerProducts,
  ] = await Promise.all([
    prisma.sellerProfile.findUnique({
      where: { id: sellerId },
      select: { status: true, balance: true, shop: { select: { name: true } } },
    }),
    // শুধু ডেলিভারড (PAID) কমিশন — ওয়ালেট লেজারে যা সত্যিই কাটা হয়েছে
    prisma.commission.aggregate({
      where: {
        sellerId,
        status: "PAID",
        order: { createdAt: { gte: start, lt: end } },
      },
      _sum: { amount: true },
    }),
    prisma.commission.aggregate({
      where: {
        sellerId,
        status: "PAID",
        order: { createdAt: { gte: prevStart, lt: prevEnd } },
      },
      _sum: { amount: true },
    }),
    prisma.returnRequest.aggregate({
      where: {
        order: { sellerId, parentId: { not: null } },
        status: "REFUNDED",
        createdAt: { gte: prevStart, lt: prevEnd },
      },
      _sum: { refundAmount: true },
    }),
    prisma.shipment.groupBy({
      by: ["status"],
      where: { order: { sellerId }, createdAt: { gte: start, lt: end } },
      _count: { _all: true },
    }),
    prisma.shipment.groupBy({
      by: ["partner"],
      where: { order: { sellerId }, createdAt: { gte: start, lt: end } },
      _count: { _all: true },
    }),
    prisma.shipment.groupBy({
      by: ["partner", "status"],
      where: { order: { sellerId }, createdAt: { gte: start, lt: end } },
      _count: { _all: true },
    }),
    prisma.returnRequest.findMany({
      where: { order: { sellerId, parentId: { not: null } }, createdAt: { gte: start, lt: end } },
      select: { status: true, refundAmount: true },
    }),
    prisma.withdrawal.findMany({
      where: { sellerId, status: { in: ["PENDING", "APPROVED"] } },
      select: { amount: true },
    }),
    prisma.product.findMany({
      where: { sellerId, deletedAt: null },
      select: {
        id: true,
        title: true,
        price: true,
        images: { orderBy: { position: "asc" }, take: 1, select: { url: true } },
        inventory: { select: { stock: true } },
      },
    }),
  ]);

  const platformCommission = Number(commissionAgg._sum?.amount ?? 0);
  const shopName = sellerProfileRow?.shop?.name ?? "";
  const sellerActive = sellerProfileRow?.status === "APPROVED" ? 1 : 0;
  const sellerPending = sellerProfileRow?.status === "PENDING" ? 1 : 0;

  const shipmentStatusMap = new Map(
    (shipmentStatusGroups as { status: string; _count: { _all: number } }[]).map((s) => [s.status, s._count._all])
  );
  const deliveryTotal = [...shipmentStatusMap.values()].reduce((a, b) => a + b, 0);
  const deliverySuccess = shipmentStatusMap.get("DELIVERED") ?? 0;
  const deliveryFailed = shipmentStatusMap.get("RETURNED") ?? 0;
  const deliveryRto = deliveryFailed;
  const deliverySuccessRate = deliveryTotal > 0 ? (deliverySuccess / deliveryTotal) * 100 : 0;
  const courierPerformance = (courierGroups as { partner: string | null; _count: { _all: number } }[]).map(
    (c) => ({ partner: c.partner ?? "অন্যান্য", count: c._count._all })
  );

  // কুরিয়ারভিত্তিক ডেলিভারি সফলতার হার
  const courierDeliveryMap = new Map<string, { total: number; delivered: number }>();
  for (const row of courierStatusGroups as { partner: string | null; status: string; _count: { _all: number } }[]) {
    const partner = row.partner ?? "অন্যান্য";
    const entry = courierDeliveryMap.get(partner) ?? { total: 0, delivered: 0 };
    entry.total += row._count._all;
    if (row.status === "DELIVERED") entry.delivered += row._count._all;
    courierDeliveryMap.set(partner, entry);
  }
  const courierDelivery = [...courierDeliveryMap.entries()]
    .map(([partner, value]) => ({
      partner,
      total: value.total,
      delivered: value.delivered,
      successRate: value.total > 0 ? (value.delivered / value.total) * 100 : 0,
    }))
    .sort((a, b) => b.total - a.total);

  // ---- wallet ও earning reconciliation ----
  const prevCommission = Number(prevCommissionAgg._sum?.amount ?? 0);
  const prevRefundTotal = Number(prevRefundAgg._sum?.refundAmount ?? 0);
  // ওয়ালেট নিয়ম: ডেলিভারি হলে subtotal − কমিশন ক্রেডিট হয়। রিটার্ন/রিফান্ড হওয়া অর্ডার
  // DELIVERED নয়, তাই deliveredRevenue থেকেই বাদ আছে — আবার রিফান্ড বাদ দিলে ডাবল কাউন্ট হতো।
  const netEarnings = Math.max(0, deliveredRevenue - platformCommission);
  const prevEarnings = Math.max(0, prevDeliveredRevenue - prevCommission);
  const prevNetSalesAdjusted = Math.max(0, prevNetSales - prevRefundTotal);
  const prevAOV = prevSalesOrderCount > 0 ? prevNetSalesAdjusted / prevSalesOrderCount : 0;
  const withdrawableBalance = Number(sellerProfileRow?.balance ?? 0);
  const pendingWithdrawals = pendingWithdrawalRows.reduce((sum, row) => sum + Number(row.amount), 0);

  // ---- new vs returning customers / repeat purchase ----
  let repeatCustomers = 0;
  for (const count of customerOrderCounts.values()) {
    if (count > 1) repeatCustomers += 1;
  }
  const repeatPurchaseRate = customers > 0 ? (repeatCustomers / customers) * 100 : 0;
  const orderCompletionRate = orders.length > 0 ? (deliveredOrders / orders.length) * 100 : 0;

  // ---- product analytics: highest revenue ও low performing ----
  const productList = [...productMap.values()];
  const revenueProducts = [...productList].sort((a, b) => b.revenue - a.revenue || b.quantity - a.quantity).slice(0, 10);
  const lowProducts: BestSellingProduct[] = sellerProducts
    .map((product) => {
      const sold = productMap.get(product.id);
      return {
        productId: product.id,
        title: product.title,
        imageUrl: product.images[0]?.url ?? null,
        price: Number(product.price),
        quantity: sold?.quantity ?? 0,
        revenue: sold?.revenue ?? 0,
        inStock: product.inventory.some((row) => row.stock > 0),
      };
    })
    .sort((a, b) => a.revenue - b.revenue || a.quantity - b.quantity)
    .slice(0, 5);

  const returnTotal = returnRows.length;
  const returnApproved = returnRows.filter((r) => r.status === "APPROVED" || r.status === "REFUNDED").length;
  const returnRejected = returnRows.filter((r) => r.status === "REJECTED").length;
  const returnPending = returnRows.filter((r) => r.status === "REQUESTED").length;
  const returnRefundAmount = returnRows.reduce((sum, r) => sum + Number(r.refundAmount ?? 0), 0);

  const deliveryCharges = orders.reduce((sum, o) => sum + Number(o.shippingCharge ?? 0), 0);
  const periodLabel =
    range === "today"
      ? bdFormat(start, { dateStyle: "long" }, locale)
      : `${bdFormat(start, { dateStyle: "medium" }, locale)} — ${bdFormat(
          new Date(end.getTime() - 1),
          { dateStyle: "medium" },
          locale
        )}`;

  return {
    range,
    granularity,
    rangeLabel,
    periodLabel,
    grossSales,
    netSales,
    deductions: refundTotal,
    totalSales: netSales,
    deliveredRevenue,
    pendingRevenue: Math.max(0, netSales - deliveredRevenue),
    averageOrderValue: salesOrderCount > 0 ? netSales / salesOrderCount : 0,
    dailyAverage: netSales / periodDays,
    totalOrders: orders.length,
    deliveredOrders,
    productsSold,
    customers,
    ordersPerCustomer: customers > 0 ? salesOrderCount / customers : 0,
    conversionRate: orders.length > 0 ? (deliveredOrders / orders.length) * 100 : 0,
    orderStatus,
    orderStatusBreakdown,
    prevGrossSales,
    prevNetSales: prevNetSalesAdjusted,
    prevOrders: prevOrders.length,
    prevDeliveredOrders,
    prevCustomers: prevCustomerIds.size,
    prevAOV,
    newCustomers,
    returningCustomers,
    customerGrowth,
    retention,
    previousSales,
    grossRevenue: grossSales,
    netRevenue: netSales,
    platformCommission,
    sellerEarnings: Math.max(0, deliveredRevenue - platformCommission),
    refundAmount: refundTotal,
    deliveryCharges,
    netEarnings,
    prevEarnings,
    withdrawableBalance,
    pendingWithdrawals,
    prevProductsSold,
    orderCompletionRate,
    repeatCustomers,
    repeatPurchaseRate,
    revenueProducts,
    lowProducts,
    courierDelivery,
    totalSellers: sellerProfileRow ? 1 : 0,
    activeSellers: sellerActive,
    pendingApprovals: sellerPending,
    topShopName: shopName,
    deliveryTotal,
    deliverySuccess,
    deliveryFailed,
    deliveryRto,
    deliverySuccessRate,
    courierPerformance,
    returnTotal,
    returnApproved,
    returnRejected,
    returnPending,
    returnRefundAmount,
    series,
    bestProducts,
    categories,
    cancellations,
  };
}
