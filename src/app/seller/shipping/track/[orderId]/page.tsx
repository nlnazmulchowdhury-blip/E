import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Clock3,
  MapPin,
  Package,
  Phone,
  RefreshCw,
  Truck,
} from "lucide-react";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { formatBDT, formatDate } from "@/lib/format";
import { getSellerShippingMeta } from "@/lib/seller-shipping";
import { courierLabel, SHIPMENT_STATUS_LABELS, type ShipmentStatus } from "@/lib/shipping";
import { getDeliveryCouriers } from "@/lib/delivery-couriers";
import { refreshShipmentTracking } from "@/lib/actions/seller-shipping";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";
export const metadata = { title: "ডেলিভারি ট্র্যাকিং" };

function statusVariant(status: string): "default" | "secondary" | "destructive" | "outline" {
  if (status === "DELIVERED") return "outline";
  if (status === "RETURNED") return "destructive";
  if (status === "PICKED_UP" || status === "IN_TRANSIT") return "default";
  return "secondary";
}

export default async function SellerShipmentTrackingPage({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  const { orderId } = await params;
  const session = await auth();
  if (!session?.user) redirect("/login");

  const profile = await prisma.sellerProfile.findUnique({
    where: { userId: session.user.id },
    include: { shop: true },
  });
  if (!profile || profile.status !== "APPROVED" || !profile.shop) {
    redirect("/access-denied");
  }

  const order = await prisma.order.findFirst({
    where: { id: orderId, sellerId: profile.id, parentId: { not: null } },
    include: {
      items: true,
      shipment: true,
      parent: true,
      user: { select: { name: true } },
    },
  });
  if (!order?.shipment) notFound();

  const [meta, couriers] = await Promise.all([
    getSellerShippingMeta(profile.id),
    getDeliveryCouriers(),
  ]);

  const shipment = order.shipment;
  const shipmentMeta = meta.shipments[order.id];
  const timeline = [...(shipmentMeta?.history ?? [])].sort(
    (a, b) => Date.parse(b.at) - Date.parse(a.at)
  );
  const status = shipment.status as ShipmentStatus;
  const isPickupPending = status === "PENDING";
  const recipientName = order.parent?.shippingName ?? order.user?.name ?? "কাস্টমার";

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link href="/seller/shipping">
            <ArrowLeft className="size-4" />
            Shipping-এ ফিরুন
          </Link>
        </Button>
        <form action={refreshShipmentTracking.bind(null, order.id)}>
          <Button type="submit" size="sm" variant="outline">
            <RefreshCw className="size-3.5" />
            কুরিয়ার থেকে আপডেট আনুন
          </Button>
        </form>
      </div>

      <div className="rounded-xl border bg-card p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold">{order.orderNumber}</h1>
            <p className="text-xs text-muted-foreground">
              {formatDate(order.createdAt)} • {formatBDT(order.total ?? order.subtotal)}
            </p>
          </div>
          <Badge variant={statusVariant(status)}>
            {SHIPMENT_STATUS_LABELS[status] ?? shipment.status}
          </Badge>
        </div>

        {isPickupPending && (
          <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
            পিকআপ রিকোয়েস্ট পাঠানো হয়েছে — ডেলিভারিম্যান প্যাকেজ নিতে আসবে। প্যাকেজ হাতে দেওয়ার
            পর স্ট্যাটাস নিজেই আপডেট হবে।
          </p>
        )}

        <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
          <div className="rounded-lg border p-3">
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Truck className="size-3.5" /> কুরিয়ার
            </p>
            <p className="mt-1 font-medium">{courierLabel(shipment.partner, couriers)}</p>
            <p className="mt-1 font-mono text-xs">{shipment.trackingCode ?? "—"}</p>
            {shipment.parcelId && (
              <p className="text-[11px] text-muted-foreground">পার্সেল আইডি: {shipment.parcelId}</p>
            )}
          </div>
          <div className="rounded-lg border p-3">
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Package className="size-3.5" /> প্যাকেজ
            </p>
            <p className="mt-1 font-medium">
              {order.items.reduce((sum, item) => sum + item.quantity, 0)}টি আইটেম
            </p>
            <p className="text-xs text-muted-foreground">
              {order.items.map((item) => item.title).join(", ")}
            </p>
          </div>
          <div className="rounded-lg border p-3 sm:col-span-2">
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <MapPin className="size-3.5" /> কোথায় যাবে
            </p>
            <p className="mt-1 font-medium">{recipientName}</p>
            <p className="flex items-center gap-1 text-xs text-muted-foreground">
              <Phone className="size-3" />
              {order.parent?.shippingPhone ?? order.shippingPhone ?? "—"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {order.parent?.shippingAddress ?? order.shippingAddress ?? "ঠিকানা দেওয়া নেই"}
            </p>
          </div>
        </div>
      </div>

      <div className="rounded-xl border bg-card">
        <div className="flex items-center gap-2 border-b p-4 text-sm font-semibold">
          <Clock3 className="size-4 text-primary" />
          অর্ডার কোথায় আছে
        </div>

        {timeline.length === 0 ? (
          <p className="p-6 text-center text-sm text-muted-foreground">
            এখনো কোনো ট্র্যাকিং আপডেট নেই। উপরের বাটনে চাপ দিয়ে কুরিয়ার থেকে আপডেট আনুন।
          </p>
        ) : (
          <ol className="relative space-y-4 p-4 pl-8">
            <span className="absolute inset-y-4 left-[19px] w-px bg-border" aria-hidden="true" />
            {timeline.map((entry, index) => (
              <li key={`${entry.at}-${index}`} className="relative">
                <span className="absolute -left-[14px] top-1 flex size-4 items-center justify-center rounded-full border bg-background">
                  {index === 0 ? (
                    <CheckCircle2 className="size-3 text-primary" />
                  ) : (
                    <span className="size-1.5 rounded-full bg-muted-foreground/60" />
                  )}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={statusVariant(entry.status)}>
                    {SHIPMENT_STATUS_LABELS[entry.status as ShipmentStatus] ?? entry.status}
                  </Badge>
                  <span className="text-[11px] text-muted-foreground">{formatDate(entry.at)}</span>
                </div>
                <p className="mt-1 text-sm">{entry.note || "—"}</p>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}
