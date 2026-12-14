import Link from "next/link";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Printer, ArrowLeft } from "lucide-react";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { resolveSellerProfile } from "@/lib/seller-context";
import { formatBDT, formatDate, dateLocaleFor } from "@/lib/format";
import { getSellerShippingMeta } from "@/lib/seller-shipping";
import { courierLabel } from "@/lib/shipping";
import { getDeliveryCouriers } from "@/lib/delivery-couriers";
import { BulkLabelManager } from "@/components/seller/bulk-label-manager";

export const dynamic = "force-dynamic";

export default async function BulkLabelsPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const profile = await resolveSellerProfile(session);
  if (!profile || profile.status !== "APPROVED" || !profile.shop) redirect("/access-denied");

  const [orders, meta, couriers] = await Promise.all([
    prisma.order.findMany({
      where: { sellerId: profile.id, parentId: { not: null } },
      include: {
        items: { select: { quantity: true } },
        shipment: true,
        parent: { select: { orderNumber: true, shippingName: true, shippingPhone: true, shippingAddress: true, total: true, paymentMethod: true } },
        user: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 500,
    }),
    getSellerShippingMeta(profile.id),
    getDeliveryCouriers(),
  ]);

  const rows = orders
    .filter((o) => o.shipment)
    .map((o) => ({
      id: o.id,
      orderNumber: o.orderNumber,
      recipientName: o.parent?.shippingName ?? o.user?.name ?? "—",
      courier: courierLabel(o.shipment!.partner, couriers),
      courierId: o.shipment!.partner ?? "",
      status: o.shipment!.status,
      trackingCode: o.shipment!.trackingCode ?? "",
      createdAt: o.createdAt.toISOString(),
      totalItems: o.items.reduce((s, i) => s + i.quantity, 0),
      cost: (meta.shipments[o.id]?.cost ?? 0) as number,
    }));

  const tSeller = await getTranslations("Seller");
  const dateLocale = dateLocaleFor(await getLocale());

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Link href="/seller/shipping" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="size-4" /> {tSeller("backToShipping")}
          </Link>
        </div>
        <h1 className="text-2xl font-bold">Bulk Shipping Labels</h1>
      </div>
      <BulkLabelManager rows={rows} dateLocale={dateLocale} />
    </div>
  );
}