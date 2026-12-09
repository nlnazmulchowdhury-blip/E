import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, MapPin, Package, Phone, Truck } from "lucide-react";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { formatBDT, formatDate } from "@/lib/format";
import { getSellerShippingMeta } from "@/lib/seller-shipping";
import { courierLabel } from "@/lib/shipping";
import { getDeliveryCouriers } from "@/lib/delivery-couriers";
import { PrintLabelButton } from "@/components/seller/print-label-button";

export const dynamic = "force-dynamic";
export const metadata = { title: "Shipping Label" };

const BAR_WIDTHS = [1, 3, 1, 2, 4, 1, 2, 1, 3, 2, 1, 4, 2, 1, 3, 1, 2, 4, 1, 2];

export default async function ShippingLabelPage({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const { orderId } = await params;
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
  const shipmentMeta = meta.shipments[order.id];
  const recipientName = order.parent?.shippingName ?? order.user?.name ?? "কাস্টমার";
  const recipientPhone = order.parent?.shippingPhone ?? "—";
  const recipientAddress = order.parent?.shippingAddress ?? "ঠিকানা দেওয়া নেই";
  const total = order.total ?? order.subtotal;
  const isCod = order.parent?.paymentMethod === "COD";

  return (
    <>
      <style>{`
        @media print {
          body * { visibility: hidden; }
          #shipping-label, #shipping-label * { visibility: visible; }
          #shipping-label {
            position: absolute;
            inset: 0 auto auto 0;
            width: 100%;
            border: 0;
            box-shadow: none;
          }
          .no-print { display: none !important; }
          @page { size: A6; margin: 8mm; }
        }
      `}</style>

      <div className="space-y-4">
        <div className="no-print flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/seller/shipping"
            className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-4" />
            Shipping-এ ফিরুন
          </Link>
          <PrintLabelButton />
        </div>

        <div
          id="shipping-label"
          className="mx-auto max-w-xl rounded-xl border-2 border-foreground/80 bg-white p-6 text-black"
        >
          <div className="flex items-start justify-between gap-4 border-b-2 border-dashed border-black/40 pb-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-black/60">
                Shipping Label
              </p>
              <h1 className="mt-1 text-xl font-bold">{profile.shop.name}</h1>
              <p className="text-xs text-black/60">
                {profile.shop.address ?? "শপের ঠিকানা দেওয়া নেই"}
              </p>
            </div>
            <span className="rounded border-2 border-black px-2 py-1 text-xs font-bold uppercase">
              {isCod ? "COD" : "Prepaid"}
            </span>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
            <div>
              <p className="text-black/50">Order</p>
              <p className="font-mono text-sm font-bold">{order.orderNumber}</p>
            </div>
            <div className="text-right">
              <p className="text-black/50">Date</p>
              <p className="font-semibold">{formatDate(order.createdAt)}</p>
            </div>
            <div>
              <p className="text-black/50">Courier</p>
              <p className="flex items-center gap-1 font-semibold">
                <Truck className="size-3.5" />
                {courierLabel(order.shipment.partner, couriers)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-black/50">Delivery Status</p>
              <p className="font-semibold">{order.shipment.status}</p>
            </div>
          </div>

          <div className="mt-5 border-y-2 border-black py-3 text-center">
            <p className="text-[10px] font-semibold uppercase tracking-widest text-black/50">
              Tracking Number
            </p>
            <p className="mt-1 font-mono text-lg font-bold tracking-wider">
              {order.shipment.trackingCode ?? "—"}
            </p>
            <div className="mt-2 flex h-10 items-end justify-center gap-[2px]" aria-hidden="true">
              {Array.from({ length: 48 }).map((_, index) => (
                <span
                  key={index}
                  className="bg-black"
                  style={{
                    width: `${BAR_WIDTHS[index % BAR_WIDTHS.length]}px`,
                    height: `${70 + (index % 3) * 10}%`,
                  }}
                />
              ))}
            </div>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-black/50">
                Ship To
              </p>
              <p className="mt-1 font-semibold">{recipientName}</p>
              <p className="mt-0.5 flex items-start gap-1 text-xs">
                <Phone className="mt-0.5 size-3 shrink-0" />
                {recipientPhone}
              </p>
              <p className="mt-1 flex items-start gap-1 text-xs">
                <MapPin className="mt-0.5 size-3 shrink-0" />
                <span>{recipientAddress}</span>
              </p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-black/50">
                Ship From
              </p>
              <p className="mt-1 font-semibold">{profile.shop.name}</p>
              <p className="mt-1 text-xs">
                {profile.shop.address ?? "শপের ঠিকানা দেওয়া নেই"}
              </p>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-3 gap-2 border-t-2 border-dashed border-black/40 pt-4 text-center text-xs">
            <div>
              <p className="text-black/50">Items</p>
              <p className="flex items-center justify-center gap-1 font-bold">
                <Package className="size-3.5" />
                {order.items.reduce((sum, item) => sum + item.quantity, 0)}
              </p>
            </div>
            <div>
              <p className="text-black/50">Shipping Cost</p>
              <p className="font-bold">
                {formatBDT(shipmentMeta?.cost ?? order.shippingCharge)}
              </p>
            </div>
            <div>
              <p className="text-black/50">{isCod ? "Collect" : "Order Total"}</p>
              <p className="font-bold">{formatBDT(total)}</p>
            </div>
          </div>

          <p className="mt-4 text-center text-[10px] text-black/50">
            Thank you for shopping with {profile.shop.name}
          </p>
        </div>
      </div>
    </>
  );
}
