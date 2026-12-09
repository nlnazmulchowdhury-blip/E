import { redirect } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  History,
  KeyRound,
  MapPin,
  Package,
  Printer,
  RotateCcw,
  Truck,
  Wallet,
} from "lucide-react";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { formatBDT, formatDate } from "@/lib/format";
import { getSellerShippingMeta } from "@/lib/seller-shipping";
import {
  SHIPMENT_STATUSES,
  SHIPMENT_STATUS_LABELS,
  courierLabel,
  type ShipmentStatus,
} from "@/lib/shipping";
import { getDeliveryCouriers } from "@/lib/delivery-couriers";
import {
  assignShipmentCourier,
  generateShippingLabel,
  retryFailedDelivery,
  updateSellerShipmentStatus,
} from "@/lib/actions/seller-shipping";
import { ShipmentForm } from "@/components/seller/shipment-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
  if (status === "RETURNED") return "destructive";
  if (status === "PICKED_UP" || status === "IN_TRANSIT") return "default";
  return "secondary";
}

export default async function SellerShippingPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const profile = await prisma.sellerProfile.findUnique({
    where: { userId: session.user.id },
    include: { shop: true },
  });
  if (!profile || profile.status !== "APPROVED" || !profile.shop) {
    redirect("/access-denied");
  }

  const [orders, meta, couriers] = await Promise.all([
    prisma.order.findMany({
      where: { sellerId: profile.id, parentId: { not: null } },
      include: {
        items: { select: { quantity: true } },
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
  const activeShipments = shipments.filter(
    (order) => order.shipment?.status !== "DELIVERED" && order.shipment?.status !== "RETURNED"
  );
  const inTransit = shipments.filter(
    (order) => order.shipment?.status === "PICKED_UP" || order.shipment?.status === "IN_TRANSIT"
  );
  const delivered = shipments.filter((order) => order.shipment?.status === "DELIVERED");
  const failed = shipments.filter(
    (order) =>
      order.shipment?.status === "RETURNED" || Boolean(meta.shipments[order.id]?.failedReason)
  );
  const totalCost = Object.values(meta.shipments).reduce(
    (sum, shipment) => sum + (shipment.cost || 0),
    0
  );

  const createOrders = orders.filter(
    (order) =>
      !["DELIVERED", "RETURNED"].includes(order.shipment?.status ?? "") &&
      !["CANCELLED", "REFUNDED", "RETURNED", "DELIVERED"].includes(order.status)
  );

  const courierOptions = activeCouriers.map((courier) => ({
    id: courier.id,
    name: courier.name,
    hasApiKey: Boolean(courier.apiKey),
  }));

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
    { label: "চালু ডেলিভারি প্লাটফর্ম", value: activeCouriers.length, icon: Truck },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">Shipping</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          অর্ডার বেছে নিয়ে ডেলিভারি প্লাটফর্মে পাঠান, ট্র্যাকিং নম্বর ও স্ট্যাটাস দেখুন,
          শিপিং লেবেল প্রিন্ট করুন — সব এক জায়গায়। কুরিয়ারের তালিকা অ্যাডমিন নিয়ন্ত্রণ করে।
        </p>
      </div>

      <section>
        <div className="mb-3 flex items-center gap-2">
          <Truck className="size-5 text-primary" />
          <h2 className="font-semibold">ডেলিভারি প্লাটফর্ম</h2>
        </div>

        {activeCouriers.length === 0 ? (
          <p className="rounded-xl border bg-card p-6 text-center text-sm text-muted-foreground">
            অ্যাডমিন এখনো কোনো ডেলিভারি API চালু করেনি। কুরিয়ার যোগ হলে এখানে তালিকা দেখা যাবে।
          </p>
        ) : (
          <div className="grid gap-3 md:grid-cols-3">
            {activeCouriers.map((courier) => (
              <div key={courier.id} className="rounded-xl border bg-card p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold">{courier.name}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {courier.apiBaseUrl || "কুরিয়ার ড্যাশবোর্ড থেকে ম্যানুয়ালি"}
                    </p>
                  </div>
                  <span className="mt-1 size-2.5 shrink-0 rounded-full bg-emerald-500" />
                </div>
                <div className="mt-4 flex items-center justify-between gap-2">
                  <Badge variant="default">চালু</Badge>
                  <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
                    <KeyRound className="size-3" />
                    {courier.apiKey ? "API key সেট" : "API key নেই"}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section>
        <div className="mb-3 flex items-center gap-2">
          <Package className="size-5 text-primary" />
          <h2 className="font-semibold">ডেলিভারি পাঠান</h2>
        </div>
        <div className="rounded-xl border bg-card p-4 sm:p-5">
          <ShipmentForm
            orders={createOrders.map((order) => ({
              id: order.id,
              orderNumber: order.orderNumber,
              customerName:
                order.parent?.shippingName ?? order.user?.name ?? "কাস্টমার",
              itemCount: order.items.reduce((sum, item) => sum + item.quantity, 0),
            }))}
            couriers={courierOptions}
          />
        </div>
      </section>

      <section>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Truck className="size-5 text-primary" />
            <h2 className="font-semibold">Shipments</h2>
          </div>
          <span className="text-xs text-muted-foreground">
            {shipments.length}টি শিপমেন্ট
          </span>
        </div>

        <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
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

        <div className="overflow-x-auto rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Order</TableHead>
                <TableHead>Courier</TableHead>
                <TableHead>Tracking Number</TableHead>
                <TableHead>Delivery Status</TableHead>
                <TableHead>Shipping Cost</TableHead>
                <TableHead className="min-w-72">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {shipments.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="py-10 text-center text-muted-foreground">
                    <Truck className="mx-auto mb-2 size-8 opacity-40" />
                    এখনো কোনো শিপমেন্ট নেই — উপরে অর্ডার নির্বাচন করে ডেলিভারিতে পাঠান
                  </TableCell>
                </TableRow>
              )}
              {shipments.map((order) => {
                const shipment = order.shipment!;
                const shipmentMeta = meta.shipments[order.id];
                return (
                  <TableRow key={order.id}>
                    <TableCell>
                      <p className="font-medium">{order.orderNumber}</p>
                      <p className="text-xs text-muted-foreground">
                        {order.parent?.shippingName ?? order.user?.name ?? "কাস্টমার"}
                      </p>
                      {order.parent?.shippingAddress && (
                        <p className="mt-1 flex max-w-56 items-start gap-1 text-[11px] text-muted-foreground">
                          <MapPin className="mt-0.5 size-3 shrink-0" />
                          <span className="line-clamp-2">{order.parent.shippingAddress}</span>
                        </p>
                      )}
                    </TableCell>
                    <TableCell className="text-sm">
                      {courierLabel(shipment.partner, couriers)}
                    </TableCell>
                    <TableCell>
                      {shipment.trackingCode ? (
                        <span className="font-mono text-xs">{shipment.trackingCode}</span>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell>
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
                    </TableCell>
                    <TableCell className="font-semibold">
                      {formatBDT(shipmentMeta?.cost ?? 0)}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap items-start gap-2">
                        <form action={generateShippingLabel.bind(null, order.id)}>
                          <Button type="submit" size="sm" variant="outline">
                            <Printer className="size-3.5" />
                            Generate Shipping Label
                          </Button>
                        </form>

                        <form
                          action={updateSellerShipmentStatus.bind(null, order.id)}
                          className="flex flex-wrap items-center gap-1.5"
                        >
                          <select
                            name="status"
                            defaultValue={shipment.status}
                            className="h-8 rounded-md border border-input bg-transparent px-2 text-xs"
                            aria-label="Delivery Status"
                          >
                            {SHIPMENT_STATUSES.map((status) => (
                              <option key={status} value={status}>
                                {SHIPMENT_STATUS_LABELS[status]}
                              </option>
                            ))}
                          </select>
                          <Input
                            name="failedReason"
                            placeholder="ব্যর্থতার কারণ"
                            className="h-8 w-28 text-xs"
                          />
                          <Button type="submit" size="sm" variant="outline">
                            Update
                          </Button>
                        </form>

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

                        {shipment.status === "RETURNED" && (
                          <form action={retryFailedDelivery.bind(null, order.id)}>
                            <Button type="submit" size="sm" variant="secondary">
                              <RotateCcw className="size-3.5" />
                              Retry
                            </Button>
                          </form>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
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

      <section>
        <div className="mb-3 flex items-center gap-2">
          <AlertTriangle className="size-5 text-destructive" />
          <h2 className="font-semibold">Failed Delivery Management</h2>
        </div>

        {failed.length === 0 ? (
          <p className="rounded-xl border bg-card p-6 text-center text-sm text-muted-foreground">
            কোনো ব্যর্থ ডেলিভারি নেই
          </p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {failed.map((order) => {
              const shipment = order.shipment!;
              const reason =
                meta.shipments[order.id]?.failedReason || "ডেলিভারি ব্যর্থ হয়েছে";
              return (
                <div key={order.id} className="rounded-xl border border-destructive/30 bg-card p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold">{order.orderNumber}</p>
                      <p className="text-xs text-muted-foreground">
                        {courierLabel(shipment.partner, couriers)}
                        {shipment.trackingCode ? ` • ${shipment.trackingCode}` : ""}
                      </p>
                    </div>
                    <Badge variant="destructive">Failed</Badge>
                  </div>
                  <p className="mt-3 rounded-lg bg-destructive/5 px-3 py-2 text-sm text-destructive">
                    {reason}
                  </p>
                  <form
                    action={retryFailedDelivery.bind(null, order.id)}
                    className="mt-3 flex flex-wrap items-center gap-2"
                  >
                    <Input
                      name="note"
                      placeholder="রিট্রাই নোট (ঐচ্ছিক)"
                      className="h-8 max-w-56 text-xs"
                    />
                    <Button type="submit" size="sm" variant="outline">
                      <RotateCcw className="size-3.5" />
                      Retry Delivery
                    </Button>
                  </form>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
