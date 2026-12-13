import Link from "next/link";
import { redirect } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  History,
  KeyRound,
  MapPin,
  Printer,
  RefreshCw,
  Truck,
  Wallet,
} from "lucide-react";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { resolveSellerProfile } from "@/lib/seller-context";
import { formatBDT, formatDate } from "@/lib/format";
import { getSellerShippingMeta } from "@/lib/seller-shipping";
import {
  SHIPMENT_STATUSES,
  SHIPMENT_STATUS_LABELS,
  courierLabel,
  isTerminalShipmentStatus,
  type ShipmentStatus,
} from "@/lib/shipping";
import { getDeliveryCouriers } from "@/lib/delivery-couriers";
import { sellerNextStatuses, TRANSITION_LABELS } from "@/lib/order-status";
import { updateOrderStatusAction } from "@/lib/actions/orders";
import { CancelOrderButton } from "@/components/seller/cancel-order-button";
import {
  assignShipmentCourier,
  generateShippingLabel,
  refreshShipmentTracking,
} from "@/lib/actions/seller-shipping";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import { ShippingStatusFilter } from "@/components/seller/shipping-status-filter";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const dynamic = "force-dynamic";
export const metadata = { title: "Shipping" };

function statusVariant(status: string): "default" | "secondary" | "destructive" | "outline" {
  if (status === "DELIVERED") return "outline";
  if (status === "RETURNED" || status === "DELIVERY_FAILED") return "destructive";
  if (status === "PICKED_UP" || status === "IN_TRANSIT" || status === "OUT_FOR_DELIVERY") {
    return "default";
  }
  return "secondary";
}

export default async function SellerShippingPage({
  searchParams,
}: {
  searchParams?: Promise<{ orderId?: string; status?: string; from?: string; to?: string; q?: string; page?: string }>;
}) {
  const sp = (await searchParams) ?? {};
  const preselectedOrderId = sp.orderId;
  const statusParam = sp.status;
  const from = sp.from;
  const to = sp.to;
  const q = (sp.q ?? "").trim();
  const page = Math.max(1, Number(sp.page) || 1);
  const session = await auth();
  if (!session?.user) redirect("/login");

  const profile = await resolveSellerProfile(session);
  if (!profile || profile.status !== "APPROVED" || !profile.shop) {
    redirect("/access-denied");
  }

  const [orders, meta, couriers] = await Promise.all([
    prisma.order.findMany({
      where: { sellerId: profile.id, parentId: { not: null } },
      include: {
        items: { select: { quantity: true, product: { select: { weight: true } } } },
        shipment: true,
        parent: {
          select: {
            orderNumber: true,
            shippingName: true,
            shippingPhone: true,
            shippingAddress: true,
            total: true,
            paymentMethod: true,
          },
        },
        user: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    getSellerShippingMeta(profile.id),
    getDeliveryCouriers(),
  ]);

  const activeCouriers = couriers.filter((courier) => courier.active);

  const shipments = orders.filter((order) => order.shipment);

  // তারিখ পরিসর ফিল্টার — from/to (yyyy-MM-dd) থাকলে সেই পরিসরের অর্ডার রাখে
  // সেলার একাউন্ট খোলার দিন থেকে আজ পর্যন্তই ফিল্টার করা যাবে
  const accountOpenDate = new Date(profile.createdAt);
  accountOpenDate.setHours(0, 0, 0, 0);
  const todayEnd = new Date();
  todayEnd.setHours(23, 59, 59, 999);
  let dateFrom = from ? new Date(from + "T00:00:00") : null;
  let dateTo = to ? new Date(to + "T23:59:59.999") : null;
  if (dateFrom && dateFrom < accountOpenDate) dateFrom = accountOpenDate;
  if (dateTo && dateTo > todayEnd) dateTo = todayEnd;
  const dateFilteredShipments = shipments.filter((order) => {
    const d = new Date(order.createdAt);
    if (dateFrom && d < dateFrom) return false;
    if (dateTo && d > dateTo) return false;
    return true;
  });

  // স্ট্যাটাস ফিল্টার — শুধু বৈধ শিপমেন্ট স্ট্যাটাস গ্রহণ করে
  const activeStatus = SHIPMENT_STATUSES.includes(statusParam as ShipmentStatus)
    ? (statusParam as ShipmentStatus)
    : null;
  const statusFilteredShipments = activeStatus
    ? dateFilteredShipments.filter((order) => order.shipment?.status === activeStatus)
    : dateFilteredShipments;
  const filteredShipments = q
    ? statusFilteredShipments.filter((order) =>
        order.orderNumber.toLowerCase().includes(q.toLowerCase())
      )
    : statusFilteredShipments;

  const pageSize = 20;
  const totalPages = Math.max(1, Math.ceil(filteredShipments.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const pagedShipments = filteredShipments.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  const statusFilters: { key: string; label: string; count: number }[] = [
    { key: "all", label: "সব", count: dateFilteredShipments.length },
    ...SHIPMENT_STATUSES.map((status) => ({
      key: status,
      label: SHIPMENT_STATUS_LABELS[status],
      count: dateFilteredShipments.filter((order) => order.shipment?.status === status).length,
    })),
  ];
  const activeShipments = dateFilteredShipments.filter(
    (order) => !isTerminalShipmentStatus(order.shipment?.status ?? "")
  );
  const inTransit = dateFilteredShipments.filter(
    (order) =>
      order.shipment?.status === "PICKED_UP" ||
      order.shipment?.status === "IN_TRANSIT" ||
      order.shipment?.status === "OUT_FOR_DELIVERY"
  );
  const delivered = dateFilteredShipments.filter((order) => order.shipment?.status === "DELIVERED");
  const failed = dateFilteredShipments.filter(
    (order) =>
      order.shipment?.status === "RETURNED" ||
      order.shipment?.status === "DELIVERY_FAILED" ||
      Boolean(meta.shipments[order.id]?.failedReason)
  );
  const totalCost = Object.values(meta.shipments).reduce(
    (sum, shipment) => sum + (shipment.cost || 0),
    0
  );


  const history = orders
    .flatMap((order) =>
      (meta.shipments[order.id]?.history ?? []).map((entry) => ({
        ...entry,
        orderId: order.id,
        orderNumber: order.orderNumber,
      }))
    )
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
    .slice(0, 40);

  const stats = [
    { label: "সক্রিয় শিপমেন্ট", value: activeShipments.length, icon: Truck },
    { label: "ট্রানজিটে", value: inTransit.length, icon: Clock3 },
    { label: "ডেলিভারড", value: delivered.length, icon: CheckCircle2 },
    { label: "ব্যর্থ ডেলিভারি", value: failed.length, icon: AlertTriangle },
    { label: "মোট শিপিং খরচ", value: formatBDT(totalCost), icon: Wallet },
  ];

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <h1 className="text-2xl font-bold">Shipping</h1>
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <ShippingStatusFilter
              options={statusFilters.map((filter) => ({
                key: filter.key,
                label: filter.label,
                count: filter.count,
              }))}
              activeKey={activeStatus ?? "all"}
              from={from}
              to={to}
              orderId={preselectedOrderId}
              q={q}
            />
            <DateRangePicker
              from={from}
              to={to}
              status={statusParam}
              orderId={preselectedOrderId}
              q={q}
              minDate={profile.createdAt.toISOString().slice(0, 10)}
              maxDate={new Date().toISOString().slice(0, 10)}
            />
          </div>
        </div>
      </div>


      <section>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Truck className="size-5 text-primary" />
            <h2 className="font-semibold">Shipments</h2>
          </div>
          <span className="text-xs text-muted-foreground">
            {filteredShipments.length}টি শিপমেন্ট
            {activeStatus
              ? ` — ${SHIPMENT_STATUS_LABELS[activeStatus]}`
              : ""}
          </span>
        </div>

        <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
          {stats.map((stat) => (
            <div key={stat.label} className="rounded-xl border bg-card px-4 py-3">
              <div className="flex items-center gap-2 text-muted-foreground">
                <stat.icon className="size-3.5" />
                <span className="text-xs">{stat.label}</span>
              </div>
              <p className="mt-1 text-lg font-semibold">{stat.value}</p>
            </div>
          ))}
        </div>

        <div className="space-y-3">
          {pagedShipments.length === 0 && (
            <p className="rounded-xl border bg-card px-4 py-10 text-center text-muted-foreground">
              <Truck className="mx-auto mb-2 size-8 opacity-40" />
              {shipments.length === 0
                ? "এখনো কোনো শিপমেন্ট নেই"
                : dateFilteredShipments.length === 0
                  ? "এই তারিখ পরিসরে কোনো শিপমেন্ট নেই"
                  : "এই অবস্থায় কোনো শিপমেন্ট নেই"}
            </p>
          )}
          {pagedShipments.map((order) => {
            const shipment = order.shipment!;
            const shipmentMeta = meta.shipments[order.id];
            return (
              <div key={order.id} className="rounded-2xl border bg-card p-4 shadow-sm sm:p-5">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0 w-full space-y-1 lg:w-auto lg:max-w-60">
                    <p className="break-all font-medium">{order.orderNumber}</p>
                    <p className="break-words text-xs text-muted-foreground">
                      {order.parent?.shippingName ?? order.user?.name ?? "কাস্টমার"}
                    </p>
                    {order.parent?.shippingAddress && (
                      <p className="flex items-start gap-1 text-[11px] text-muted-foreground">
                        <MapPin className="mt-0.5 size-3 shrink-0" />
                        <span className="line-clamp-2">{order.parent.shippingAddress}</span>
                      </p>
                    )}
                  </div>

                  <div className="grid min-w-0 flex-1 grid-cols-1 gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
                    <div className="min-w-0">
                      <p className="text-[11px] text-muted-foreground">কুরিয়ার</p>
                      <p className="truncate">{courierLabel(shipment.partner, couriers)}</p>
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] text-muted-foreground">ট্র্যাকিং নম্বর</p>
                      {shipment.trackingCode ? (
                        <p className="break-all font-mono text-xs">{shipment.trackingCode}</p>
                      ) : (
                        <p className="text-xs text-muted-foreground">—</p>
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] text-muted-foreground">ডেলিভারি অবস্থা</p>
                      <Badge variant={statusVariant(shipment.status)}>
                        {SHIPMENT_STATUS_LABELS[shipment.status as ShipmentStatus] ??
                          shipment.status}
                      </Badge>
                      {shipmentMeta?.labelGeneratedAt && (
                        <p className="mt-1 flex items-center gap-1 text-[11px] text-muted-foreground">
                          <Printer className="size-3" />
                          লেবেল তৈরি হয়েছে
                        </p>
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] text-muted-foreground">শিপিং খরচ</p>
                      <p className="font-semibold">{formatBDT(shipmentMeta?.cost ?? 0)}</p>
                    </div>
                  </div>

                  <div className="flex w-full flex-wrap items-start gap-2 rounded-xl border border-dashed border-border/70 bg-muted/30 p-3 lg:w-auto lg:max-w-72 lg:justify-end">
                    <Button asChild size="sm" variant="ghost">
                      <Link href={`/seller/shipping/track/${order.id}`}>
                        <MapPin className="size-3.5" />
                        ট্র্যাকিং
                      </Link>
                    </Button>

                    <form action={generateShippingLabel.bind(null, order.id)}>
                      <Button type="submit" size="sm" variant="outline">
                        <Printer className="size-3.5" />
                        লেবেল
                      </Button>
                    </form>

                    {/* ডেলিভারি স্ট্যাটাস সেলার নিজে বদলায় না — কুরিয়ার API থেকে আসে */}
                    {!isTerminalShipmentStatus(shipment.status) && (
                      <form action={refreshShipmentTracking.bind(null, order.id)}>
                        <Button type="submit" size="sm" variant="outline">
                          <RefreshCw className="size-3.5" />
                          কুরিয়ার আপডেট
                        </Button>
                      </form>
                    )}

                    {/* অর্ডার কনফার্ম / বাতিল — সেলার নিজে করতে পারে */}
                    {sellerNextStatuses(order.status).includes("CONFIRMED") && (
                      <form action={updateOrderStatusAction.bind(null, order.id, "CONFIRMED")}>
                        <Button type="submit" size="sm" variant="default">
                          {TRANSITION_LABELS.CONFIRMED}
                        </Button>
                      </form>
                    )}
                    {sellerNextStatuses(order.status).includes("CANCELLED") && (
                      <CancelOrderButton orderId={order.id} />
                    )}

                    {!shipment.parcelId && (
                      <form
                        action={assignShipmentCourier.bind(null, order.id)}
                        className="flex flex-wrap items-center gap-1.5"
                      >
                        <select
                          name="partner"
                          defaultValue={shipment.partner ?? ""}
                          className="h-8 rounded-md border border-input bg-transparent px-2 text-xs"
                          aria-label="ডেলিভারি প্লাটফর্ম"
                        >
                          {shipment.partner &&
                            !activeCouriers.some(
                              (courier) => courier.id === shipment.partner
                            ) && (
                              <option value={shipment.partner}>
                                {courierLabel(shipment.partner, couriers)}
                              </option>
                            )}
                          {activeCouriers.map((courier) => (
                            <option key={courier.id} value={courier.id}>
                              {courier.name}
                            </option>
                          ))}
                        </select>
                        <Button type="submit" size="sm" variant="outline">
                          কুরিয়ার বদলান
                        </Button>
                      </form>
                    )}

                    {shipment.status === "RETURNED" && (
                      <p className="text-[11px] text-muted-foreground">
                        প্যাকেজ ফেরত এসেছে। নতুন করে পাঠাতে হবে।
                      </p>
                    )}

                    <Button asChild variant="ghost" size="sm">
                      <Link href={`/seller/shipping/${order.id}`}>ডিটেইল</Link>
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {totalPages > 1 && (
          <div className="mt-4 flex items-center justify-center gap-2">
            {currentPage > 1 && (
              <Link
                href={`/seller/shipping?${new URLSearchParams({
                  ...(activeStatus ? { status: activeStatus } : {}),
                  ...(from ? { from } : {}),
                  ...(to ? { to } : {}),
                  ...(preselectedOrderId ? { orderId: preselectedOrderId } : {}),
                  ...(q ? { q } : {}),
                  page: String(currentPage - 1),
                }).toString()}`}
                className="rounded-md border px-3 py-1.5 text-sm hover:bg-muted"
              >
                আগে
              </Link>
            )}
            <span className="text-sm text-muted-foreground">
              {currentPage} / {totalPages}
            </span>
            {currentPage < totalPages && (
              <Link
                href={`/seller/shipping?${new URLSearchParams({
                  ...(activeStatus ? { status: activeStatus } : {}),
                  ...(from ? { from } : {}),
                  ...(to ? { to } : {}),
                  ...(preselectedOrderId ? { orderId: preselectedOrderId } : {}),
                  ...(q ? { q } : {}),
                  page: String(currentPage + 1),
                }).toString()}`}
                className="rounded-md border px-3 py-1.5 text-sm hover:bg-muted"
              >
                পরে
              </Link>
            )}
          </div>
        )}
      </section>

      <section>
        <div className="mb-3 flex items-center gap-2">
          <History className="size-5 text-primary" />
          <h2 className="font-semibold">Delivery History</h2>
        </div>

        {history.length === 0 ? (
          <p className="rounded-xl border bg-card p-6 text-center text-sm text-muted-foreground">
            শিপমেন্ট তৈরি বা স্ট্যাটাস আপডেট করলে ডেলিভারি হিস্ট্রি এখানে দেখা যাবে
          </p>
        ) : (
          <div className="overflow-x-auto rounded-xl border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Order</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Note</TableHead>
                  <TableHead className="text-right">সময়</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {history.map((entry, index) => (
                  <TableRow key={`${entry.orderId}-${entry.at}-${index}`}>
                    <TableCell className="font-medium">{entry.orderNumber}</TableCell>
                    <TableCell>
                      <Badge variant={statusVariant(entry.status)}>
                        {SHIPMENT_STATUS_LABELS[entry.status as ShipmentStatus] ??
                          entry.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {entry.note || "—"}
                    </TableCell>
                    <TableCell className="text-right text-xs text-muted-foreground">
                      {formatDate(entry.at)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>

    </div>
  );
}
