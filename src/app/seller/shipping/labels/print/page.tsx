import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { headers } from "next/headers";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { resolveSellerProfile } from "@/lib/seller-context";
import { formatBDT, formatDate } from "@/lib/format";
import { getSellerShippingMeta } from "@/lib/seller-shipping";
import { courierLabel } from "@/lib/shipping";
import { getDeliveryCouriers } from "@/lib/delivery-couriers";
import { getSiteSettings, SITE_SETTING_KEYS } from "@/lib/site-settings";
import { BulkLabelPrint } from "@/components/seller/bulk-label-print";

export const dynamic = "force-dynamic";

type LabelProps = {
  shopName: string;
  sellerPhone: string;
  sellerReturnAddress: string;
  recipientName: string;
  recipientPhone: string;
  recipientAddress: string;
  deliveryInstructions: string;
  orderNumber: string;
  orderReference?: string;
  orderDate: string;
  courierName: string;
  shipmentStatus: string;
  trackingCode: string;
  barcodeUrl: string;
  qrUrl: string;
  trackingUrl: string;
  totalItems: number;
  parcelWeight?: string;
  products?: string;
  shippingCost: string;
  total: string;
  isCod: boolean;
  siteName: string;
  supportPhone: string;
  supportEmail: string;
};

export default async function BulkLabelPrintPage({
  searchParams,
}: {
  searchParams?: Promise<{ ids?: string; size?: string }>;
}) {
  const sp = (await searchParams) ?? {};
  const ids = (sp.ids ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  if (ids.length === 0) redirect("/seller/shipping/labels");

  const session = await auth();
  if (!session?.user) redirect("/login");
  const profile = await resolveSellerProfile(session);
  if (!profile || profile.status !== "APPROVED" || !profile.shop) redirect("/access-denied");

  // শিপমেন্ট না থাকা অর্ডারের লেবেল বানানো যায় না — ওগুলো বাদ দিই
  // (নাহলে নিচে order.shipment!.partner লাইনে ক্র্যাশ করে)
  const orders = await prisma.order.findMany({
    where: {
      id: { in: ids },
      sellerId: profile.id,
      parentId: { not: null },
      shipment: { isNot: null },
    },
    include: { items: { include: { product: { select: { weight: true } } } }, shipment: true, parent: true, user: { select: { name: true, phone: true } } },
  });
  if (orders.length === 0) redirect("/seller/shipping/labels");

  const [meta, couriers, settings, headerList] = await Promise.all([
    getSellerShippingMeta(profile.id),
    getDeliveryCouriers(),
    getSiteSettings([SITE_SETTING_KEYS.siteName, SITE_SETTING_KEYS.supportPhone, SITE_SETTING_KEYS.supportEmail, SITE_SETTING_KEYS.orderPhone]),
    headers(),
  ]);

  const host = headerList.get("host") ?? "localhost:3000";
  const proto = headerList.get("x-forwarded-proto") ?? "http";
  const origin = `${proto}://${host}`;
  const siteName = (settings[SITE_SETTING_KEYS.siteName] as string) || "TemoBay";
  const supportPhone = (settings[SITE_SETTING_KEYS.supportPhone] as string) || (settings[SITE_SETTING_KEYS.orderPhone] as string) || "—";
  const supportEmail = (settings[SITE_SETTING_KEYS.supportEmail] as string) || "—";

  const labels: LabelProps[] = orders.map((order) => {
    const shipmentMeta = meta.shipments[order.id];
    const parent = order.parent;
    const recipientName = parent?.shippingName ?? order.user?.name ?? "—";
    const recipientPhone = parent?.shippingPhone ?? order.user?.phone ?? "—";
    const recipientAddress = parent?.shippingAddress ?? "—";
    const deliveryInstructions = order.note ?? parent?.note ?? "—";
    const totalItems = order.items.reduce((sum, item) => sum + item.quantity, 0);
    const parcelWeight = order.items.reduce((sum, item) => sum + item.quantity * (Number((item as any).product?.weight) || 0), 0);
    const products = order.items
      .map((i) => `${i.title}${i.quantity > 1 ? ` x${i.quantity}` : ""}${i.variantName ? ` (${i.variantName})` : ""}`)
      .join(", ");
    const grossTotal = Number(parent?.total ?? order.total ?? order.subtotal ?? 0);
    const advancePaid = parent?.advanceRequired
      ? Number(parent.advancePaymentAmount ?? parent.shippingCharge ?? 0)
      : 0;
    const total = Math.max(0, grossTotal - advancePaid);
    const isCod = parent?.paymentMethod === "COD" || advancePaid > 0;
    const courierName = courierLabel(order.shipment!.partner, couriers);
    const trackingCode = order.shipment!.trackingCode ?? "";
    const shippingCost =
      shipmentMeta?.cost && shipmentMeta.cost > 0
        ? shipmentMeta.cost
        : (order.shippingCharge?.toNumber?.() ?? Number(order.shippingCharge)) > 0
          ? order.shippingCharge
          : (parent?.shippingCharge ?? 0);
    const orderDate = formatDate(order.createdAt);
    const orderReference = parent?.orderNumber && parent.orderNumber !== order.orderNumber ? parent.orderNumber : "—";
    const trackingTargetId = parent?.id ?? order.id;
    const trackingUrl = `${origin}/account/orders/${trackingTargetId}`;
    const barcodeUrl = trackingCode ? `https://barcode.tec-it.com/barcode.ashx?data=${encodeURIComponent(trackingCode)}&code=Code128&dpi=96` : "";
    const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=120x120&data=${encodeURIComponent(trackingUrl)}`;
    const sellerPhone = session.user?.phone ?? "—";
    const sellerReturnAddress = profile.shop!.address ?? "—";

    return {
      shopName: profile.shop!.name,
      sellerPhone,
      sellerReturnAddress,
      recipientName,
      recipientPhone,
      recipientAddress,
      deliveryInstructions,
      orderNumber: order.orderNumber,
      orderReference,
      orderDate,
      courierName,
      shipmentStatus: order.shipment!.status,
      trackingCode,
      barcodeUrl,
      qrUrl,
      trackingUrl,
      totalItems,
      parcelWeight: parcelWeight > 0 ? `${parcelWeight.toFixed(2)} kg` : "—",
      products,
      shippingCost: formatBDT(shippingCost),
      total: formatBDT(total),
      isCod,
      siteName,
      supportPhone,
      supportEmail,
    };
  });

  const size = sp.size || "a6";

  return <BulkLabelPrint labels={labels} initialSize={size} />;
}