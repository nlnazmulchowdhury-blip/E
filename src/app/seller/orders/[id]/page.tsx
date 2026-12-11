import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, MapPin, Phone, Truck, User as UserIcon } from "lucide-react";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { formatBDT, formatDate } from "@/lib/format";
import {
  ORDER_FLOW,
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  TRANSITION_LABELS,
  sellerNextStatuses,
  type OrderStatus,
} from "@/lib/order-status";
import { SHIPMENT_STATUS_LABELS, courierLabel, type ShipmentStatus } from "@/lib/shipping";
import { getDeliveryCouriers } from "@/lib/delivery-couriers";
import { getSellerShippingMeta } from "@/lib/seller-shipping";
import { updateOrderStatusAction } from "@/lib/actions/orders";
import { packOrderForPickup } from "@/lib/actions/seller-shipping";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export const metadata = { title: "অর্ডার ডিটেইল" };

export default async function SellerOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user) redirect("/login");

  const profile = await prisma.sellerProfile.findUnique({ where: { userId: session.user.id } });
  if (!profile || profile.status !== "APPROVED") redirect("/access-denied");

  // Ownership চেক: শুধু নিজের সাব-অর্ডার দেখা যাবে
  const order = await prisma.order.findUnique({
    where: { id, sellerId: profile.id },
    include: {
      items: true,
      shipment: true,
      parent: {
        select: {
          shippingName: true,
          shippingPhone: true,
          shippingAddress: true,
          paymentMethod: true,
        },
      },
      statusHistory: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!order || !order.parentId) notFound();

  const [couriers, meta] = await Promise.all([
    getDeliveryCouriers(),
    getSellerShippingMeta(profile.id),
  ]);

  const nextStatuses = sellerNextStatuses(order.status);
  const shipment = order.shipment;
  const timeline = [...(meta.shipments[order.id]?.history ?? [])].sort(
    (a, b) => Date.parse(b.at) - Date.parse(a.at)
  );
  const flowIndex = ORDER_FLOW.indexOf(order.status as (typeof ORDER_FLOW)[number]);

  return (
    <div className="max-w-3xl">
      <Button asChild variant="ghost" size="sm" className="mb-4 -ml-2">
        <Link href="/seller/orders">
          <ArrowLeft className="size-4" />
          অর্ডার লিস্টে ফিরুন
        </Link>
      </Button>

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{order.orderNumber}</h1>
          <p className="text-sm text-muted-foreground">{formatDate(order.createdAt)}</p>
        </div>
        <Badge variant={order.status === "CANCELLED" ? "destructive" : "default"}>
          {ORDER_STATUS_LABELS[order.status as OrderStatus] ?? order.status}
        </Badge>
      </div>

      {/* অর্ডার ধাপ */}
      <div className="mb-6 rounded-xl border bg-card p-4">
        <div className="flex flex-wrap gap-2 text-xs">
          {ORDER_FLOW.map((step, index) => (
            <span
              key={step}
              className={
                index <= flowIndex
                  ? "rounded-full bg-primary/10 px-2.5 py-1 font-semibold text-primary"
                  : "rounded-full bg-muted px-2.5 py-1 text-muted-foreground"
              }
            >
              {ORDER_STATUS_LABELS[step]}
            </span>
          ))}
        </div>
        {shipment?.status === "PENDING" && (
          <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
            কুরিয়ারে পিকআপ রিকোয়েস্ট পাঠানো হয়েছে। ডেলিভারিম্যান প্যাকেজ নিলে অর্ডার নিজেই
            &quot;পাঠানো হয়েছে&quot; হবে। সেলার নিজে ডেলিভারি সম্পন্ন করতে পারে না।
          </p>
        )}
      </div>

      {/* আইটেম তালিকা */}
      <div className="mb-6 rounded-xl border bg-card">
        <div className="border-b p-4 text-sm font-semibold">আইটেম</div>
        <div className="divide-y">
          {order.items.map((item) => (
            <div key={item.id} className="flex items-center gap-4 p-4">
              <div className="min-w-0 flex-1">
                <p className="font-medium">{item.title}</p>
                <p className="text-xs text-muted-foreground">
                  {formatBDT(item.price)} × {item.quantity}
                </p>
              </div>
              <span className="font-semibold">{formatBDT(item.price.mul(item.quantity))}</span>
            </div>
          ))}
        </div>
        <div className="flex items-center justify-between border-t p-4">
          <span className="text-sm text-muted-foreground">সাব-অর্ডার মোট</span>
          <span className="text-lg font-bold">{formatBDT(order.total ?? order.subtotal)}</span>
        </div>
      </div>

      {/* ডেলিভারি তথ্য */}
      <div className="mb-6 rounded-xl border bg-card p-4">
        <div className="mb-3 flex items-center gap-2 text-sm font-semibold">
          <Truck className="size-4" />
          ডেলিভারি তথ্য
        </div>
        <div className="grid gap-2 text-sm sm:grid-cols-3">
          <p className="flex items-center gap-2">
            <UserIcon className="size-4 text-muted-foreground" />
            {order.parent?.shippingName ?? order.shippingName ?? "—"}
          </p>
          <p className="flex items-center gap-2">
            <Phone className="size-4 text-muted-foreground" />
            {order.parent?.shippingPhone ?? order.shippingPhone ?? "—"}
          </p>
          <p className="flex items-start gap-2 text-muted-foreground sm:col-span-3">
            <MapPin className="mt-0.5 size-4 shrink-0" />
            {order.parent?.shippingAddress ?? order.shippingAddress}
          </p>
          <p className="text-xs text-muted-foreground sm:col-span-3">
            পেমেন্ট: {PAYMENT_METHOD_LABELS[order.paymentMethod ?? ""] ?? "—"} • ডেলিভারি:{" "}
            {order.deliveryMethod === "EXPRESS" ? "এক্সপ্রেস" : "স্ট্যান্ডার্ড"}
            {order.note && ` • নোট: ${order.note}`}
          </p>
        </div>
      </div>

      {/* কুরিয়ার ও ট্র্যাকিং */}
      <div className="mb-6 rounded-xl border bg-card p-4">
        <div className="mb-3 flex items-center gap-2 text-sm font-semibold">
          <Truck className="size-4" />
          কুরিয়ার তথ্য
        </div>
        {shipment ? (
          <>
            <div className="grid gap-3 text-sm sm:grid-cols-2">
              <div className="rounded-lg border p-3">
                <p className="text-xs text-muted-foreground">কুরিয়ার</p>
                <p className="font-medium">{courierLabel(shipment.partner, couriers)}</p>
              </div>
              <div className="rounded-lg border p-3">
                <p className="text-xs text-muted-foreground">কনসাইনমেন্ট আইডি</p>
                <p className="font-mono text-sm">{shipment.parcelId ?? "—"}</p>
              </div>
              <div className="rounded-lg border p-3">
                <p className="text-xs text-muted-foreground">ট্র্যাকিং নম্বর</p>
                <p className="font-mono text-sm">{shipment.trackingCode ?? "—"}</p>
              </div>
              <div className="rounded-lg border p-3">
                <p className="text-xs text-muted-foreground">শিপমেন্ট তারিখ</p>
                <p className="text-sm">
                  {shipment.shippedAt ? formatDate(shipment.shippedAt) : "এখনো পিকআপ হয়নি"}
                </p>
              </div>
              <div className="rounded-lg border p-3 sm:col-span-2">
                <p className="text-xs text-muted-foreground">বর্তমান ডেলিভারি অবস্থা</p>
                <Badge variant="secondary" className="mt-1">
                  {SHIPMENT_STATUS_LABELS[shipment.status as ShipmentStatus] ?? shipment.status}
                </Badge>
              </div>
            </div>
            <Button asChild size="sm" variant="outline" className="mt-3">
              <Link href={`/seller/shipping/track/${order.id}`}>
                ট্র্যাকিং টাইমলাইন দেখুন
              </Link>
            </Button>
            {timeline.length > 0 && (
              <ol className="mt-3 space-y-2 border-t pt-3 text-xs">
                {timeline.slice(0, 3).map((entry, index) => (
                  <li key={`${entry.at}-${index}`} className="flex justify-between gap-3">
                    <span>{entry.note}</span>
                    <span className="shrink-0 text-muted-foreground">{formatDate(entry.at)}</span>
                  </li>
                ))}
              </ol>
            )}
          </>
        ) : (
          <p className="text-sm text-muted-foreground">
            এখনো কুরিয়ারে পাঠানো হয়নি। প্যাক করে &quot;পিকআপ রিকোয়েস্ট পাঠান&quot; দিন।
          </p>
        )}
      </div>

      {/* স্ট্যাটাস আপডেট — ডেলিভারি বাটন নেই */}
      {nextStatuses.length > 0 && (
        <div className="mb-6 rounded-xl border bg-card p-4">
          <p className="mb-3 text-sm font-semibold">অর্ডার হ্যান্ডেল করুন</p>
          <div className="flex flex-wrap gap-2">
            {nextStatuses.map((status) => (
              <form
                key={status}
                action={
                  status === "PACKED"
                    ? packOrderForPickup.bind(null, order.id)
                    : updateOrderStatusAction.bind(null, order.id, status)
                }
              >
                <Button
                  type="submit"
                  size="sm"
                  variant={status === "CANCELLED" ? "destructive" : "default"}
                >
                  {TRANSITION_LABELS[status] ?? status}
                </Button>
              </form>
            ))}
          </div>
        </div>
      )}

      {/* স্ট্যাটাস হিস্ট্রি */}
      <div className="rounded-xl border bg-card">
        <div className="border-b p-4 text-sm font-semibold">স্ট্যাটাস হিস্ট্রি</div>
        <div className="divide-y">
          {order.statusHistory.length === 0 && (
            <p className="p-4 text-sm text-muted-foreground">কোনো হিস্ট্রি নেই</p>
          )}
          {order.statusHistory.map((h) => (
            <div key={h.id} className="flex items-center justify-between gap-3 p-4 text-sm">
              <div>
                <p>
                  {h.fromStatus ? (
                    <>
                      <span className="text-muted-foreground">
                        {ORDER_STATUS_LABELS[h.fromStatus as OrderStatus] ?? h.fromStatus}
                      </span>
                      {" → "}
                    </>
                  ) : null}
                  <span className="font-medium">
                    {ORDER_STATUS_LABELS[h.toStatus as OrderStatus] ?? h.toStatus}
                  </span>
                </p>
                {h.note && <p className="text-xs text-muted-foreground">{h.note}</p>}
              </div>
              <span className="text-xs text-muted-foreground">{formatDate(h.createdAt)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
