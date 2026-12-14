import { prisma } from "@/lib/prisma";

export type ReportRange = { from: Date; to: Date };

export type CategoryRevenue = { label: string; value: number };

export type SalesTrendPoint = { label: string; values: number[] };

export type ReportsData = {
  totalOrders: number;
  totalSales: number;
  prevTotalOrders: number;
  prevTotalSales: number;
  deliveredOrders: number;
  deliveredRevenue: number;
  refundTotal: number;
  paymentBreakdown: { method: string; count: number; amount: number }[];
  statusBreakdown: { status: string; count: number }[];
  topProducts: { productId: string; title: string; quantity: number; revenue: number; image: string | null }[];
  topSellers: { sellerId: string | null; shop: string; amount: number }[];
  userCount: number;
  sellerCount: number;
  productCount: number;
  pendingReturnCount: number;
  // new
  averageOrderValue: number;
  newCustomers: number;
  prevNewCustomers: number;
  returningCustomers: number;
  customerGrowth: number;
  customerRetention: number;
  cancelledOrders: number;
  returnedOrders: number;
  shippedOrders: number;
  processingOrders: number;
  pendingOrders: number;
  deliverySuccessRate: number;
  cancellationRate: number;
  returnRate: number;
  conversionRate: number;
  categoryRevenue: CategoryRevenue[];
  salesTrend: SalesTrendPoint[];
  previousSalesTrend: SalesTrendPoint[];
  periodDays: number;
  // delivery analytics
  deliveryTotal: number;
  deliverySuccess: number;
  deliveryFailed: number;
  deliveryRto: number;
  deliverySuccessRate2: number;
  courierPerformance: { partner: string; count: number }[];
  // revenue analytics
  grossRevenue: number;
  netRevenue: number;
  platformCommission: number;
  sellerEarnings: number;
  deliveryCharges: number;
  // seller analytics
  activeSellers: number;
  pendingSellers: number;
};

function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function addDays(d: Date, n: number) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

function fmtLabel(d: Date) {
  return `${d.getDate()}/${d.getMonth() + 1}`;
}

export async function getReportsData(range?: ReportRange): Promise<ReportsData> {
  const now = new Date();
  const to = range?.to ?? now;
  const from = range?.from ?? addDays(to, -30);
  const periodMs = to.getTime() - from.getTime();
  const periodDays = Math.max(1, Math.round(periodMs / (1000 * 60 * 60 * 24)));
  const prevFrom = addDays(from, -periodDays);
  const prevTo = from;

  const inPeriod = { gte: from, lt: to };
  const inPrev = { gte: prevFrom, lt: prevTo };

  const [
    orderAgg,
    prevOrderAgg,
    deliveredAgg,
    refundAgg,
    paymentBreakdown,
    statusBreakdown,
    topSellerGroups,
    userCount,
    sellerCount,
    productCount,
    pendingReturnCount,
    newCustomersCount,
    prevNewCustomersCount,
    shipmentStatusGroups,
    shipmentPartnerGroups,
    commissionAgg,
    shippingChargeAgg,
    activeSellersCount,
    pendingSellersCount,
    orderItemsForCategory,
  ] = await Promise.all([
    prisma.order.aggregate({
      where: { parentId: null, createdAt: inPeriod },
      _sum: { subtotal: true },
      _count: true,
    }),
    prisma.order.aggregate({
      where: { parentId: null, createdAt: inPrev },
      _sum: { subtotal: true },
      _count: true,
    }),
    prisma.order.aggregate({
      where: { parentId: null, status: "DELIVERED", createdAt: inPeriod },
      _sum: { subtotal: true },
      _count: true,
    }),
    prisma.transaction.aggregate({
      where: { type: "REFUND", createdAt: inPeriod },
      _sum: { amount: true },
    }),
    prisma.order.groupBy({
      by: ["paymentMethod"],
      where: { parentId: null, createdAt: inPeriod },
      _count: { _all: true },
      _sum: { subtotal: true },
    }),
    prisma.order.groupBy({
      by: ["status"],
      where: { parentId: null, createdAt: inPeriod },
      _count: { _all: true },
    }),
    prisma.order.groupBy({
      by: ["sellerId"],
      where: { parentId: { not: null }, createdAt: inPeriod },
      _sum: { subtotal: true },
      orderBy: { _sum: { subtotal: "desc" } },
      take: 10,
    }),
    prisma.user.count({ where: { role: "CUSTOMER" } }),
    prisma.sellerProfile.count({ where: { deletedAt: null } }),
    prisma.product.count({ where: { deletedAt: null } }),
    prisma.returnRequest.count({ where: { status: "REQUESTED", createdAt: inPeriod } }),
    prisma.user.count({ where: { role: "CUSTOMER", createdAt: inPeriod } }),
    prisma.user.count({ where: { role: "CUSTOMER", createdAt: inPrev } }),
    prisma.shipment.groupBy({
      by: ["status"],
      where: { createdAt: inPeriod },
      _count: { _all: true },
    }),
    prisma.shipment.groupBy({
      by: ["partner"],
      where: { createdAt: inPeriod },
      _count: { _all: true },
    }),
    prisma.commission.aggregate({
      where: { createdAt: inPeriod },
      _sum: { amount: true },
    }),
    prisma.order.aggregate({
      where: { parentId: null, createdAt: inPeriod },
      _sum: { shippingCharge: true },
    }),
    prisma.sellerProfile.count({ where: { deletedAt: null, status: "APPROVED" } }),
    prisma.sellerProfile.count({ where: { deletedAt: null, status: "PENDING" } }),
    prisma.orderItem.findMany({
      where: { order: { parentId: null, createdAt: inPeriod } },
      select: {
        productId: true,
        quantity: true,
        price: true,
        product: { select: { category: { select: { name: true } } } },
      },
    }),
  ]);

  const catMap = new Map<string, number>();
  const prodRevMap = new Map<string, number>();
  const prodQtyMap = new Map<string, number>();
  for (const it of orderItemsForCategory) {
    const name = it.product?.category?.name ?? "অন্যান্য";
    const rev = Number(it.price) * it.quantity;
    catMap.set(name, (catMap.get(name) ?? 0) + rev);
    prodRevMap.set(it.productId, (prodRevMap.get(it.productId) ?? 0) + rev);
    prodQtyMap.set(it.productId, (prodQtyMap.get(it.productId) ?? 0) + it.quantity);
  }
  const topProductIds = [...prodQtyMap.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([id]) => id);
  const productIds = topProductIds;

  const sellerIds = topSellerGroups
    .map((g) => g.sellerId)
    .filter((id): id is string => id !== null);

  const [products, sellers] = await Promise.all([
    productIds.length
      ? prisma.product.findMany({
          where: { id: { in: productIds } },
          select: { id: true, title: true, images: { orderBy: { position: "asc" }, take: 1 } },
        })
      : Promise.resolve([]),
    sellerIds.length
      ? prisma.sellerProfile.findMany({
          where: { id: { in: sellerIds } },
          select: { id: true, shop: { select: { name: true } } },
        })
      : Promise.resolve([]),
  ]);

  const productTitle = new Map(products.map((p) => [p.id, p.title]));
  const shopName = new Map(sellers.map((s) => [s.id, s.shop?.name ?? "—"]));

  const categoryRevenue: CategoryRevenue[] = [...catMap.entries()]
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 6);

  // status counts
  const statusCountMap = new Map(statusBreakdown.map((s) => [s.status, s._count._all]));
  const pendingOrders = statusCountMap.get("PENDING") ?? 0;
  const processingOrders = statusCountMap.get("PROCESSING") ?? 0;
  const shippedOrders = statusCountMap.get("SHIPPED") ?? 0;
  const deliveredOrders = deliveredAgg._count;
  const cancelledOrders = statusCountMap.get("CANCELLED") ?? 0;
  const returnedOrders = statusCountMap.get("RETURNED") ?? 0;

  const totalOrders = orderAgg._count;
  const totalSales = Number(orderAgg._sum.subtotal ?? 0);
  const averageOrderValue = totalOrders > 0 ? totalSales / totalOrders : 0;
  const deliverySuccessRate =
    totalOrders > 0 ? (deliveredOrders / totalOrders) * 100 : 0;
  const cancellationRate = totalOrders > 0 ? (cancelledOrders / totalOrders) * 100 : 0;
  const returnRate = totalOrders > 0 ? (returnedOrders / totalOrders) * 100 : 0;
  // conversion rate: orders per 100 customers (proxy)
  const conversionRate = userCount > 0 ? (totalOrders / userCount) * 100 : 0;

  // returning customers: distinct customers with >1 order in period
  const customerOrderCounts = await prisma.order.groupBy({
    by: ["userId"],
    where: { parentId: null, createdAt: inPeriod },
    _count: { _all: true },
  });
  const returningCustomers = customerOrderCounts.filter(
    (c) => c.userId !== null && ((c._count as { _all: number })._all ?? 0) > 1
  ).length;

  // sales trend: daily buckets
  const ordersInPeriod = await prisma.order.findMany({
    where: { parentId: null, createdAt: inPeriod },
    select: { createdAt: true, subtotal: true },
  });
  const prevOrdersInPeriod = await prisma.order.findMany({
    where: { parentId: null, createdAt: inPrev },
    select: { createdAt: true, subtotal: true },
  });

  const bucketDaily = (orders: { createdAt: Date; subtotal: unknown }[], days: number, start: Date) => {
    const buckets: number[] = Array.from({ length: days }, () => 0);
    for (const o of orders) {
      const idx = Math.floor((o.createdAt.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
      if (idx >= 0 && idx < days) buckets[idx] += Number(o.subtotal ?? 0);
    }
    return buckets;
  };

  const curBuckets = bucketDaily(ordersInPeriod, periodDays, from);
  const prevBuckets = bucketDaily(prevOrdersInPeriod, periodDays, prevFrom);

  // label every Nth day
  const labelStep = periodDays > 15 ? Math.ceil(periodDays / 8) : 1;
  const salesTrend: SalesTrendPoint[] = curBuckets.map((v, i) => ({
    label: i % labelStep === 0 ? fmtLabel(addDays(from, i)) : "",
    values: [v, prevBuckets[i] ?? 0],
  }));
  if (salesTrend.every((p) => p.label === "")) {
    salesTrend.forEach((p, i) => (p.label = fmtLabel(addDays(from, i))));
  }
  const previousSalesTrend: SalesTrendPoint[] = salesTrend.map((p) => ({
    label: p.label,
    values: [p.values[1] ?? 0],
  }));

  // delivery analytics
  const shipmentStatusMap = new Map(
    (shipmentStatusGroups as { status: string; _count: { _all: number } }[]).map((s) => [s.status, s._count._all])
  );
  const deliverySuccess = shipmentStatusMap.get("DELIVERED") ?? 0;
  const deliveryFailed = shipmentStatusMap.get("RETURNED") ?? 0;
  const deliveryTotal = [...shipmentStatusMap.values()].reduce((a, b) => a + b, 0);
  const deliveryRto = deliveryFailed;
  const deliverySuccessRate2 = deliveryTotal > 0 ? (deliverySuccess / deliveryTotal) * 100 : 0;
  const courierPerformance = (shipmentPartnerGroups as { partner: string | null; _count: { _all: number } }[]).map(
    (s) => ({ partner: s.partner ?? "অন্যান্য", count: s._count._all })
  );

  const platformCommission = Number(commissionAgg._sum?.amount ?? 0);
  const deliveryCharges = Number(shippingChargeAgg._sum?.shippingCharge ?? 0);

  return {
    totalOrders,
    totalSales,
    prevTotalOrders: prevOrderAgg._count,
    prevTotalSales: Number(prevOrderAgg._sum.subtotal ?? 0),
    deliveredOrders,
    deliveredRevenue: Number(deliveredAgg._sum.subtotal ?? 0),
    refundTotal: Number(refundAgg._sum.amount ?? 0),
    paymentBreakdown: paymentBreakdown.map((p) => ({
      method: p.paymentMethod ?? "UNKNOWN",
      count: p._count._all,
      amount: Number(p._sum.subtotal ?? 0),
    })),
    statusBreakdown: statusBreakdown.map((s) => ({
      status: s.status,
      count: s._count._all,
    })),
    topProducts: topProductIds.map((id) => {
      const prod = products.find((p) => p.id === id) as { images?: { url: string }[] } | undefined;
      return {
        productId: id,
        title: productTitle.get(id) ?? "—",
        quantity: prodQtyMap.get(id) ?? 0,
        revenue: prodRevMap.get(id) ?? 0,
        image: prod?.images?.[0]?.url ?? null,
      };
    }),
    topSellers: topSellerGroups.map((g) => ({
      sellerId: g.sellerId,
      shop: g.sellerId ? (shopName.get(g.sellerId) ?? "—") : "TemoBay (প্ল্যাটফর্ম)",
      amount: Number(g._sum.subtotal ?? 0),
    })),
    userCount,
    sellerCount,
    productCount,
    pendingReturnCount,
    averageOrderValue,
    newCustomers: newCustomersCount,
    prevNewCustomers: prevNewCustomersCount,
    returningCustomers,
    customerGrowth: prevNewCustomersCount === 0 ? (newCustomersCount > 0 ? 100 : 0) : ((newCustomersCount - prevNewCustomersCount) / prevNewCustomersCount) * 100,
    customerRetention: userCount > 0 ? (returningCustomers / userCount) * 100 : 0,
    cancelledOrders,
    returnedOrders,
    shippedOrders,
    processingOrders,
    pendingOrders,
    deliverySuccessRate,
    cancellationRate,
    returnRate,
    conversionRate,
    categoryRevenue,
    salesTrend,
    previousSalesTrend,
    periodDays,
    deliveryTotal,
    deliverySuccess,
    deliveryFailed,
    deliveryRto,
    deliverySuccessRate2,
    courierPerformance,
    grossRevenue: totalSales,
    netRevenue: Number(deliveredAgg._sum.subtotal ?? 0) - Number(refundAgg._sum.amount ?? 0),
    platformCommission,
    sellerEarnings: Number(deliveredAgg._sum.subtotal ?? 0) - platformCommission,
    deliveryCharges,
    activeSellers: activeSellersCount,
    pendingSellers: pendingSellersCount,
  };
}
