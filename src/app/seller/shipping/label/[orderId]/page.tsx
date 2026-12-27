import { getTranslations } from "next-intl/server";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { resolveSellerProfile } from "@/lib/seller-context";
import { formatBDT, formatDate } from "@/lib/format";
import { getSellerShippingMeta } from "@/lib/seller-shipping";
import { courierLabel } from "@/lib/shipping";
import { getDeliveryCouriers } from "@/lib/delivery-couriers";
import { getSiteSettings, SITE_SETTING_KEYS } from "@/lib/site-settings";
import { ShippingLabelView } from "@/components/seller/shipping-label-view";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getTranslations("SellerShippingLabel");
  return { title: t("title") };
}

export default async function ShippingLabelPage({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const { orderId } = await params;
  const profile = await resolveSellerProfile(session);
  if (!profile || profile.status !== "APPROVED" || !profile.shop) {
    redirect("/access-denied");
  }

  const order = await prisma.order.findFirst({
    where: { id: orderId, sellerId: profile.id, parentId: { not: null } },
    include: {
      items: { include: { product: { select: { weight: true } } } },
      shipment: true,
      parent: true,
      user: { select: { name: true, phone: true } },
    },
  });
  if (!order) notFound();
  const shipment = order.shipment;

  const [meta, couriers, settings, headerList] = await Promise.all([
    getSellerShippingMeta(profile.id),
    getDeliveryCouriers(),
    getSiteSettings([
      SITE_SETTING_KEYS.siteName,
      SITE_SETTING_KEYS.supportPhone,
      SITE_SETTING_KEYS.supportEmail,
      SITE_SETTING_KEYS.orderPhone,
    ]),
    headers(),
  ]);

  const shipmentMeta = meta.shipments[order.id];
  const parent = order.parent;
  const recipientName = parent?.shippingName ?? order.user?.name ?? "—";
  const recipientPhone = parent?.shippingPhone ?? order.user?.phone ?? "—";
  const recipientAddress = parent?.shippingAddress ?? "—";
  const deliveryInstructions = order.note ?? parent?.note ?? "—";
  const totalItems = order.items.reduce((sum, item) => sum + item.quantity, 0);
  const parcelWeight = order.items.reduce((sum, item) => sum + item.quantity * (Number(item.product?.weight) || 0), 0);
  const products = order.items
    .map((i) => `${i.title}${i.quantity > 1 ? ` x${i.quantity}` : ""}${i.variantName ? ` (${i.variantName})` : ""}`)
    .join(", ");
  const grossTotal = Number(parent?.total ?? order.total ?? order.subtotal ?? 0);
  const advancePaid = parent?.advanceRequired
    ? Number(parent.advancePaymentAmount ?? parent.shippingCharge ?? 0)
    : 0;
  const total = Math.max(0, grossTotal - advancePaid);
  const isCod = parent?.paymentMethod === "COD" || advancePaid > 0;
  const courierName = shipment ? courierLabel(shipment.partner, couriers) : "—";
  const trackingCode = shipment?.trackingCode ?? "";
  const shippingCost =
    shipmentMeta?.cost && shipmentMeta.cost > 0
      ? shipmentMeta.cost
      : (order.shippingCharge?.toNumber?.() ?? Number(order.shippingCharge)) > 0
        ? order.shippingCharge
        : (parent?.shippingCharge ?? 0);
  const orderDate = formatDate(order.createdAt);
  const orderReference = parent?.orderNumber && parent.orderNumber !== order.orderNumber ? parent.orderNumber : "—";

  const siteName = (settings[SITE_SETTING_KEYS.siteName] as string) || "TemoBay";
  const supportPhone =
    (settings[SITE_SETTING_KEYS.supportPhone] as string) ||
    (settings[SITE_SETTING_KEYS.orderPhone] as string) ||
    "—";
  const supportEmail = (settings[SITE_SETTING_KEYS.supportEmail] as string) || "—";

  const host = headerList.get("host") ?? "localhost:3000";
  const proto = headerList.get("x-forwarded-proto") ?? "http";
  const origin = `${proto}://${host}`;
  const trackingTargetId = parent?.id ?? order.id;
  const trackingUrl = `${origin}/account/orders/${trackingTargetId}`;

  const barcodeUrl = trackingCode
    ? `https://barcode.tec-it.com/barcode.ashx?data=${encodeURIComponent(trackingCode)}&code=Code128&dpi=96`
    : "";
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=120x120&data=${encodeURIComponent(trackingUrl)}`;

  const sellerPhone = session.user?.phone ?? "—";
  const sellerReturnAddress = profile.shop.address ?? "—";

  return (
    <ShippingLabelView
      shopName={profile.shop.name}
      sellerPhone={sellerPhone}
      sellerReturnAddress={sellerReturnAddress}
      recipientName={recipientName}
      recipientPhone={recipientPhone}
      recipientAddress={recipientAddress}
      deliveryInstructions={deliveryInstructions}
      orderNumber={order.orderNumber}
      orderReference={orderReference}
      orderDate={orderDate}
      courierName={courierName}
      shipmentStatus={shipment?.status ?? "—"}
      trackingCode={trackingCode}
      barcodeUrl={barcodeUrl}
      qrUrl={qrUrl}
      trackingUrl={trackingUrl}
      totalItems={totalItems}
      parcelWeight={parcelWeight > 0 ? `${parcelWeight.toFixed(2)} kg` : "—"}
      products={products}
      shippingCost={formatBDT(shippingCost)}
      total={formatBDT(total)}
      isCod={isCod}
      siteName={siteName}
      supportPhone={supportPhone}
      supportEmail={supportEmail}
    />
  );
}
