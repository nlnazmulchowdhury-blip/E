import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Clock,
  MapPin,
  Package,
  Phone,
  ShoppingCart,
  Truck,
  User as UserIcon,
} from "lucide-react";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { resolveSellerProfile } from "@/lib/seller-context";
import { formatBDT, formatDate } from "@/lib/format";
import {
  ORDER_FLOW,
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  TRANSITION_LABELS,
  sellerNextStatuses,
  type OrderStatus,
} from "@/lib/order-status";
import { SHIPMENT_STATUS_LABELS, courierLabel, type ShipmentStatus } from "@/lib/shipping";
import { getDeliveryCouriers } from "@/lib/delivery-couriers";
import { getSellerShippingMeta } from "@/lib/seller-shipping";
import { updateOrderStatusAction } from "@/lib/actions/orders";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CancelOrderButton } from "@/components/seller/cancel-order-button";

export const dynamic = "force-dynamic";

export const metadata = { title: "শিপমেন্ট ডিটেইল" };

export default async function SellerShippingDetailPage({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  const { orderId } = await params;
  const session = await auth();
  if (!session?.user) redirect("/login");

  const profile = await resolveSellerProfile(session);
  if (!profile || profile.status !== "APPROVED") redirect("/access-denied");

  const order = await prisma.order.findUnique({
    where: { id: orderId, sellerId: profile.id },
    include: {
      items: { include: { product: { include: { images: { take: 1, orderBy: { position: "asc" } } } } } },
      shipment: true,
      user: { select: { name: true, phone: true, avatarUrl: true } },
      parent: {
        select: {
          note: true,
          shippingName: true,
          shippingPhone: true,
          shippingAddress: true,
          paymentMethod: true,
          paymentStatus: true,
          deliveryMethod: true,
          shippingCharge: true,
          discount: true,
          total: true,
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
  const statusLabel = ORDER_STATUS_LABELS[order.status as OrderStatus] ?? order.status;
  const cancelled = order.status === "CANCELLED";

  const paymentMethodLabel =
    PAYMENT_METHOD_LABELS[(order.parent?.paymentMethod ?? order.paymentMethod ?? "") as string] ??
    "পেমেন্ট অজানা";
  const paymentStatusLabel =
    PAYMENT_STATUS_LABELS[(order.parent?.paymentStatus ?? order.paymentStatus ?? "") as string] ??
    order.parent?.paymentStatus ??
    "—";
  const paid = (order.parent?.paymentStatus ?? order.paymentStatus) === "PAID";

  const shippingCharge = Number(order.parent?.shippingCharge ?? 0);
  const discount = Number(order.discount ?? 0);
  const total = Number(
    order.parent?.total ??
      Number(order.subtotal) - discount + shippingCharge
  );
  const weightCharge =
    total - Number(order.subtotal) - shippingCharge + discount;

  // প্রতিটি ধাপ কবে হয়েছে — স্ট্যাটাস হিস্ট্রি থেকে
  const stepTimes: Record<string, string> = {};
  for (const entry of [...order.statusHistory].reverse()) {
    if (!stepTimes[entry.toStatus]) stepTimes[entry.toStatus] = entry.createdAt.toISOString();
  }
  stepTimes["PENDING"] = order.createdAt.toISOString();

  const customerName = order.user?.name ?? order.parent?.shippingName ?? "কাস্টমার";
  const customerPhone = order.user?.phone ?? order.parent?.shippingPhone ?? null;
  const address = order.parent?.shippingAddress ?? order.shippingAddress ?? "—";
  const addressParts = address.split(",").map((part) => part.trim()).filter(Boolean);
  const area =
    addressParts.length >= 2
      ? `${addressParts[addressParts.length - 2]}, ${addressParts[addressParts.length - 1]}`
      : address;
  const customerNote = order.parent?.note ?? null;
  const sellerNote = order.note && order.note !== customerNote ? order.note : null;

  return (
    <div className="mx-auto max-w-5xl space-y-5 pb-10">
      <Button asChild variant="ghost" size="sm" className="-ml-2 w-fit">
        <Link href="/seller/shipping">
          <ArrowLeft className="size-4" />
          ফিরে যান
        </Link>
      </Button>

      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <ShoppingCart className="size-5" />
          </span>
          <div className="space-y-1">
            <h1 className="text-2xl font-bold tracking-tight">অর্ডার বিস্তারিত</h1>
          </div>
        </div>
        <div className="flex flex-col items-end gap-2">
          <span
            className={
              cancelled
                ? "rounded-full bg-red-100 px-4 py-1.5 text-sm font-semibold text-red-700"
                : "rounded-full bg-emerald-100 px-4 py-1.5 text-sm font-semibold text-emerald-700"
            }
          >
            অর্ডার #{order.orderNumber}
          </span>
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <CalendarDays className="size-3.5" />
            অর্ডার তারিখ: {formatDate(order.createdAt)}
          </span>
        </div>
      </div>

      {/* Stepper */}
      <div className="rounded-2xl border bg-card p-5 shadow-sm">
        <div className="flex flex-wrap items-start gap-2">
          {ORDER_FLOW.map((step, index) => {
            const done = index < flowIndex;
            const current = index === flowIndex;
            const time = stepTimes[step];
            return (
              <div key={step} className="flex flex-1 items-start gap-2">
                <div className="flex flex-col items-center gap-1.5 text-center">
                  <span
                    className={
                      done
                        ? "flex size-9 items-center justify-center rounded-full bg-emerald-500 text-white"
                        : current
                          ? "flex size-9 items-center justify-center rounded-full bg-amber-400 text-white"
                          : "flex size-9 items-center justify-center rounded-full bg-muted text-muted-foreground"
                    }
                  >
                    {done ? (
                      <CheckCircle2 className="size-5" />
                    ) : current ? (
                      <Truck className="size-5" />
                    ) : (
                      <Clock className="size-4" />
                    )}
                  </span>
                  <span
                    className={
                      done || current
                        ? "text-xs font-semibold"
                        : "text-xs text-muted-foreground"
                    }
                  >
                    {ORDER_STATUS_LABELS[step]}
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    {done && time
                      ? formatDate(time)
                      : current
                        ? "চলছে..."
                        : "অপেক্ষায়"}
                  </span>
                </div>
                {index < ORDER_FLOW.length - 1 && (
                  <span
                    className={
                      done
                        ? "mt-4 h-0.5 flex-1 rounded bg-emerald-400"
                        : "mt-4 h-0.5 flex-1 rounded bg-muted"
                    }
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Items + Summary */}
      <div className="grid gap-5 lg:grid-cols-[1.15fr_1fr]">
        <div className="space-y-5">
          <div className="rounded-2xl border bg-card shadow-sm">
            <div className="flex items-center gap-2 border-b px-5 py-3.5">
              <Package className="size-4 text-primary" />
              <h2 className="text-sm font-semibold">প্যাকেজের বিবরণ</h2>
            </div>
            <div className="divide-y">
              {order.items.map((item) => (
                <div key={item.id} className="flex items-center gap-4 px-5 py-3.5">
                  <div className="size-16 shrink-0 overflow-hidden rounded-xl bg-muted">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={
                        (item.color && (item.product as any)?.optionImages?.colors?.[item.color]) ||
                        (item.size && (item.product as any)?.optionImages?.sizes?.[item.size]) ||
                        item.product?.images?.[0]?.url ||
                        "/placeholder.svg"
                      }
                      alt={item.title}
                      className="size-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{item.title}</p>
                    <p className="text-sm text-muted-foreground">
                      {item.size ? `সাইজ: ${item.size}` : ""}
                      {item.size && item.color ? " | " : ""}
                      {item.color ? `কালার: ${item.color}` : ""}
                      {!item.size && !item.color && (item.variantName ?? "—")}
                    </p>
                    <p className="mt-1 font-semibold">{formatBDT(item.price)}</p>
                  </div>
                  <span className="shrink-0 rounded-full bg-emerald-100 px-3 py-1 text-xs font-medium text-emerald-700">
                    × {item.quantity} পিস
                  </span>
                </div>
              ))}
            </div>
            {customerNote && (
              <div className="border-t p-4">
                <div className="rounded-xl border border-sky-200 bg-sky-50 p-3.5">
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <p className="flex items-center gap-1.5 text-xs font-semibold text-sky-800">
                      <ShoppingCart className="size-3.5" />
                      কাস্টমারের চাহিদা / নোট
                    </p>
                    <span className="rounded-full bg-white/70 px-2 py-0.5 text-[10px] font-medium text-sky-700">
                      কাস্টমারের মেসেজ
                    </span>
                  </div>
                  <p className="text-sm text-sky-900">&ldquo;{customerNote}&rdquo;</p>
                </div>
              </div>
            )}
          </div>

          <div className="rounded-2xl border bg-card p-5 shadow-sm">
            <div className="mb-4 flex items-center gap-2">
              <UserIcon className="size-4 text-primary" />
              <h2 className="text-sm font-semibold">কাস্টমারের তথ্য</h2>
            </div>
            <div className="space-y-3 text-sm">
              <div className="flex items-center gap-3">
                <span className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary/10 text-primary">
                  {order.user?.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={order.user.avatarUrl} alt={customerName} className="size-full object-cover" />
                  ) : (
                    <UserIcon className="size-5" />
                  )}
                </span>
                <span className="flex items-center gap-1.5 font-medium">
                  {customerName}
                  <CheckCircle2 className="size-4 text-sky-500" />
                </span>
              </div>
              <div className="flex items-center gap-3">
                <Phone className="size-4 text-muted-foreground" />
                <span>{customerPhone ?? order.parent?.shippingPhone ?? "—"}</span>
              </div>
              <div className="flex items-start gap-3">
                <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <span className="text-muted-foreground">{address}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-5">
          <div className="rounded-2xl border bg-card p-5 shadow-sm">
            <h2 className="mb-4 text-sm font-semibold">অর্ডার সারসংক্ষেপ</h2>
            <div className="space-y-2.5 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">পণ্যের দাম</span>
                <span className="font-medium">{formatBDT(Number(order.subtotal))}</span>
              </div>
              {discount > 0 && (
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">ছাড়</span>
                  <span className="font-medium text-emerald-600">- {formatBDT(discount)}</span>
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">ডেলিভারি চার্জ</span>
                <span className="font-medium">{formatBDT(shippingCharge)}</span>
              </div>
              {weightCharge > 0 && (
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">ওজন চার্জ</span>
                  <span className="font-medium">{formatBDT(weightCharge)}</span>
                </div>
              )}
              <div className="flex items-center justify-between border-t pt-3">
                <span className="font-semibold">মোট পরিমাণ:</span>
                <span className="rounded-lg bg-amber-400 px-3 py-1 text-base font-bold text-amber-950">
                  {formatBDT(total)}
                </span>
              </div>
            </div>
            <div className="mt-4 space-y-2.5 border-t pt-4 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">পেমেন্ট পদ্ধতি:</span>
                <span className="flex items-center gap-1.5 font-medium">
                  <span className="flex size-5 items-center justify-center rounded bg-pink-500 text-[10px] font-bold text-white">
                    ৳
                  </span>
                  {paymentMethodLabel}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">পেমেন্ট স্ট্যাটাস:</span>
                <span
                  className={
                    paid
                      ? "flex items-center gap-1.5 font-medium text-emerald-600"
                      : "flex items-center gap-1.5 font-medium text-amber-600"
                  }
                >
                  {paid ? <CheckCircle2 className="size-4" /> : <Clock className="size-4" />}
                  {paymentStatusLabel}
                </span>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border bg-card p-5 shadow-sm">
            <div className="mb-4 flex items-center gap-2">
              <Truck className="size-4 text-primary" />
              <h2 className="text-sm font-semibold">ডেলিভারি ও ট্র্যাকিং</h2>
            </div>
            <div className="space-y-3 text-sm">
              <div className="flex items-center gap-2">
                <span className="flex size-9 items-center justify-center rounded-lg bg-red-50 text-xs font-bold text-red-600">
                  {shipment ? courierLabel(shipment.partner, couriers).slice(0, 3).toUpperCase() : "—"}
                </span>
                <span className="font-medium">
                  {shipment ? courierLabel(shipment.partner, couriers) : "কুরিয়ার নির্ধারিত হয়নি"}
                </span>
                {shipment && (
                  <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-semibold text-sky-700">
                    লাইভ
                  </span>
                )}
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">ট্র্যাকিং নম্বর:</span>
                <span className="font-mono">{shipment?.trackingCode ?? shipment?.parcelId ?? "-"}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">ডেলিভারি এলাকা:</span>
                <span className="font-medium">{area}</span>
              </div>
              {shipment && (
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">অবস্থা:</span>
                  <Badge variant="secondary">
                    {SHIPMENT_STATUS_LABELS[shipment.status as ShipmentStatus] ?? shipment.status}
                  </Badge>
                </div>
              )}
              <div className="flex flex-wrap gap-2 pt-1">
                {shipment ? (
                  <Button asChild size="sm" variant="outline" className="rounded-full">
                    <Link href={`/seller/shipping/track/${order.id}`}>ট্র্যাকিং দেখুন</Link>
                  </Button>
                ) : (
                  <Button asChild size="sm" variant="outline" className="rounded-full">
                    <Link href={`/seller/shipping?orderId=${order.id}`}>কুরিয়ারে পাঠান</Link>
                  </Button>
                )}
                <Button asChild size="sm" variant="outline" className="rounded-full">
                  <Link href={`/seller/shipping?orderId=${order.id}`}>কুরিয়ার সাপোর্ট</Link>
                </Button>
              </div>
              {timeline.length > 0 && (
                <ol className="space-y-1.5 border-t pt-3 text-xs">
                  {timeline.slice(0, 3).map((entry, index) => (
                    <li
                      key={`${entry.at}-${index}`}
                      className="flex items-center justify-between gap-3 text-muted-foreground"
                    >
                      <span>{entry.note}</span>
                      <span className="shrink-0">{formatDate(entry.at)}</span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Note + Actions */}
      <div className="grid gap-5 lg:grid-cols-[1.15fr_1fr]">
        <div className="rounded-2xl border bg-card p-5 shadow-sm">
          <div className="mb-3 flex items-center gap-2">
            <AlertCircle className="size-4 text-primary" />
            <h2 className="text-sm font-semibold">অর্ডার নোট</h2>
          </div>
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900">
            {sellerNote ?? customerNote ?? "কোনো নোট নেই।"}
            <p className="mt-2 text-xs text-amber-700">অর্ডার সময়: {formatDate(order.createdAt)}</p>
          </div>
        </div>

        <div className="rounded-2xl border bg-card p-5 shadow-sm">
          <h2 className="mb-3 text-sm font-semibold">অ্যাকশন</h2>
          {nextStatuses.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {nextStatuses.map((status) =>
                status === "CANCELLED" ? (
                  <CancelOrderButton key={status} orderId={order.id} />
                ) : (
                  <form key={status} action={updateOrderStatusAction.bind(null, order.id, status)}>
                    <Button type="submit" size="sm" variant="default" className="rounded-full px-5">
                      {TRANSITION_LABELS[status] ?? status}
                    </Button>
                  </form>
                )
              )}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              এই অর্ডারে এখন কোনো অ্যাকশন নেই।
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            {order.status !== "PENDING" &&
              order.status !== "CANCELLED" &&
              order.status !== "RETURNED" &&
              order.status !== "REFUNDED" &&
              order.status !== "DELIVERED" && (
                <Button asChild variant="outline" size="sm" className="rounded-full px-5">
                  <Link href={`/seller/shipping?orderId=${order.id}`}>মেনেজ করুন</Link>
                </Button>
              )}
            {statusLabel && !cancelled && (
              <span className="flex items-center gap-1.5 rounded-full bg-muted px-3 py-1.5 text-xs text-muted-foreground">
                বর্তমান অবস্থা: {statusLabel}
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
        <span className="flex items-center gap-2">
          <CheckCircle2 className="size-4" />
          এই অর্ডারের সব তথ্য সঠিকভাবে আপডেট করুন, যাতে কাস্টমার ও সাপোর্ট টিম সহজেই বুঝতে পারে।
        </span>
        <span className="flex items-center gap-1.5 rounded-full bg-white/70 px-2.5 py-1 text-xs font-medium text-emerald-700">
          <CheckCircle2 className="size-3.5" />
          নিশ্চিত ও নিরীক্ষযোগ্য
        </span>
      </div>
    </div>
  );
}
