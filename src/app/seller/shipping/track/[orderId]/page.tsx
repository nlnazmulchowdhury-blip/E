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
import { resolveSellerProfile } from "@/lib/seller-context";
import { getLocale, getTranslations } from "next-intl/server";
import { formatBDT, formatDate, dateLocaleFor } from "@/lib/format";
import { getSellerShippingMeta } from "@/lib/seller-shipping";
import { courierLabel, type ShipmentStatus } from "@/lib/shipping";
import { getDeliveryCouriers } from "@/lib/delivery-couriers";
import { refreshShipmentTracking } from "@/lib/actions/seller-shipping";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getTranslations("SellerTrack");
  return { title: t("title") };
}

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
  const t = await getTranslations("SellerTrack");
  const tSeller = await getTranslations("Seller");
  const tShipment = await getTranslations("ShipmentStatus");
  const dateLocale = dateLocaleFor(await getLocale());
  const session = await auth();
  if (!session?.user) redirect("/login");

  const profile = await resolveSellerProfile(session);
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
  const recipientName = order.parent?.shippingName ?? order.user?.name ?? tSeller("customer");

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link href="/seller/shipping">
            <ArrowLeft className="size-4" />
            {t("backToShipping")}
          </Link>
        </Button>
        <form action={refreshShipmentTracking.bind(null, order.id)}>
          <Button type="submit" size="sm" variant="outline">
            <RefreshCw className="size-3.5" />
            {t("refresh")}
          </Button>
        </form>
      </div>

      <div className="rounded-xl border bg-card p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold">{order.orderNumber}</h1>
            <p className="text-xs text-muted-foreground">
              {formatDate(order.createdAt, dateLocale)} • {formatBDT(order.total ?? order.subtotal)}
            </p>
          </div>
          <Badge variant={statusVariant(status)}>
            {tShipment.has(status as ShipmentStatus) ? tShipment(status as ShipmentStatus) : shipment.status}
          </Badge>
        </div>

        {isPickupPending && (
          <p className="mt-3 rounded-lg bg-primary px-3 py-2 text-xs text-warning-hover">
            {t("pickupSentNote")}
          </p>
        )}

        <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
          <div className="rounded-lg border p-3">
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Truck className="size-3.5" /> {t("courier")}
            </p>
            <p className="mt-1 font-medium">{courierLabel(shipment.partner, couriers)}</p>
            <p className="mt-1 font-mono text-xs">{shipment.trackingCode ?? "—"}</p>
            {shipment.parcelId && (
              <p className="text-[11px] text-muted-foreground">{t("parcelId", { id: shipment.parcelId })}</p>
            )}
          </div>
          <div className="rounded-lg border p-3">
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Package className="size-3.5" /> {t("packageLabel")}
            </p>
            <p className="mt-1 font-medium">
              {tSeller("itemsCount", { count: order.items.reduce((sum, item) => sum + item.quantity, 0) })}
            </p>
            <p className="text-xs text-muted-foreground">
              {order.items.map((item) => item.title).join(", ")}
            </p>
          </div>
          <div className="rounded-lg border p-3 sm:col-span-2">
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <MapPin className="size-3.5" /> {t("destination")}
            </p>
            <p className="mt-1 font-medium">{recipientName}</p>
            <p className="flex items-center gap-1 text-xs text-muted-foreground">
              <Phone className="size-3" />
              {order.parent?.shippingPhone ?? order.shippingPhone ?? "—"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {order.parent?.shippingAddress ?? order.shippingAddress ?? t("noAddress")}
            </p>
          </div>
        </div>
      </div>

      <div className="rounded-xl border bg-card">
        <div className="flex items-center gap-2 border-b p-4 text-sm font-semibold">
          <Clock3 className="size-4 text-primary" />
          {t("location")}
        </div>

        {timeline.length === 0 ? (
          <p className="p-6 text-center text-sm text-muted-foreground">
            {t("noUpdates")}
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
                    {tShipment.has(entry.status as ShipmentStatus) ? tShipment(entry.status as ShipmentStatus) : entry.status}
                  </Badge>
                  <span className="text-[11px] text-muted-foreground">{formatDate(entry.at, dateLocale)}</span>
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
