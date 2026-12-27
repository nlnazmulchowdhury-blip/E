import Link from "next/link";
import { redirect, notFound } from "next/navigation";
import {
  ArrowLeft,
  Banknote,
  Check,
  ClipboardList,
  Headset,
  MessageCircle,
  Package,
  Phone,
  ShieldCheck,
  Store,
  Truck,
} from "lucide-react";
import { auth } from "@/auth";
import { getOrderById } from "@/lib/data";
import { prisma } from "@/lib/prisma";
import {
  normalizeSellerShippingMeta,
  sellerShippingKey,
} from "@/lib/seller-shipping";
import { formatBDT, formatDate } from "@/lib/format";
import {
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  type OrderStatus,
} from "@/lib/order-status";
import { CancelOrderButton } from "@/components/orders/cancel-order-button";
import { PaymentSuccessCleaner } from "@/components/orders/payment-success-cleaner";
import { BackButtonGuard } from "@/components/orders/back-button-guard";
import { getPaymentLogos } from "@/lib/site-settings";
import { OrderReturnsPanel } from "@/components/orders/order-returns-panel";

export const dynamic = "force-dynamic";

const STEPS = [
  { label: "অর্ডার প্লেসড", statuses: ["PENDING"] },
  { label: "প্রসেসিং", statuses: ["CONFIRMED", "PROCESSING", "PACKED"] },
  { label: "শিপড", statuses: ["SHIPPED"] },
  { label: "ডেলিভারি সম্পন্ন", statuses: ["DELIVERED"] },
];

const STAGE_BY_STATUS: Record<string, number> = {
  PENDING: 0,
  CONFIRMED: 1,
  PROCESSING: 1,
  PACKED: 1,
  SHIPPED: 2,
  DELIVERED: 3,
};

const COURIER_LABELS: Record<string, string> = {
  INHOUSE: "TemoBay ডেলিভারি",
  PATHOA: "Pathao",
  STEADFAST: "Steadfast",
  REDX: "Redx",
};

const SHIPMENT_STATUS_LABELS: Record<string, string> = {
  PENDING: "কুরিয়ারে বুক হয়েছে",
  PICKED_UP: "কুরিয়ার পিকআপ করেছে",
  IN_TRANSIT: "পথে আছে",
  OUT_FOR_DELIVERY: "ডেলিভারির জন্য বেরিয়েছে",
  DELIVERY_FAILED: "ডেলিভারি ব্যর্থ",
  DELIVERED: "ডেলিভারি সম্পন্ন",
  RETURNED: "ফেরত এসেছে",
};

function isClosed(status: string) {
  return ["CANCELLED", "RETURNED", "REFUNDED"].includes(status);
}

function formatStepDate(date: Date | string) {
  const value = new Date(date);
  const day = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short" }).format(value);
  const time = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(value);
  return `${day}, ${time}`;
}

function trackingHeadline(status: string) {
  if (status === "DELIVERED") return "অর্ডারটি সফলভাবে ডেলিভারি হয়েছে";
  if (status === "SHIPPED") return "আপনার অর্ডার পথে আছে";
  if (isClosed(status)) return "অর্ডারটি বন্ধ করা হয়েছে";
  return "আপনার অর্ডার প্রস্তুত হচ্ছে";
}

const BANNER_TONES = {
  emerald: {
    box: "border-success/30 bg-success-soft",
    title: "text-success-hover",
    text: "text-success-hover",
    icon: "bg-success text-white",
  },
  sky: {
    box: "border-info/30 bg-info-soft",
    title: "text-info-hover",
    text: "text-info-hover",
    icon: "bg-info text-white",
  },
  amber: {
    box: "border-primary bg-primary",
    title: "text-warning-hover",
    text: "text-warning-hover",
    icon: "bg-warning text-white",
  },
  rose: {
    box: "border-danger/30 bg-danger-soft",
    title: "text-danger-hover",
    text: "text-danger-hover",
    icon: "bg-danger text-white",
  },
};

function trackingBanner(status: string) {
  if (status === "DELIVERED") {
    return {
      tone: BANNER_TONES.emerald,
      title: "আপনার অর্ডার ডেলিভারি হয়েছে!",
      text: "TemoBay থেকে শপিং করার জন্য ধন্যবাদ।",
      emoji: "🎉",
    };
  }
  if (status === "SHIPPED") {
    return {
      tone: BANNER_TONES.emerald,
      title: "আপনার অর্ডার পাঠানো হয়েছে!",
      text: "শীঘ্রই এটি আপনার কাছে পৌঁছে যাবে। TemoBay থেকে শপিং করার জন্য ধন্যবাদ।",
      emoji: "🎉",
    };
  }
  if (status === "CANCELLED") {
    return {
      tone: BANNER_TONES.rose,
      title: "অর্ডারটি বাতিল করা হয়েছে",
      text: "কোনো প্রশ্ন থাকলে আমাদের সাপোর্টে যোগাযোগ করুন।",
      emoji: "",
    };
  }
  if (status === "RETURNED" || status === "REFUNDED") {
    return {
      tone: BANNER_TONES.amber,
      title: status === "RETURNED" ? "অর্ডারটি ফেরত দেওয়া হয়েছে" : "টাকা ফেরত দেওয়া হয়েছে",
      text: "বিস্তারিত জানতে আমাদের সাপোর্টে যোগাযোগ করুন।",
      emoji: "",
    };
  }
  return {
    tone: BANNER_TONES.sky,
    title: "আপনার অর্ডার প্রস্তুত হচ্ছে",
    text: "অর্ডার প্রস্তুত হলেই কুরিয়ারে পাঠানো হবে এবং ট্র্যাকিং কোড দেওয়া হবে।",
    emoji: "",
  };
}

function courierTone(partner: string | null) {
  if (partner === "PATHOA") return "bg-danger";
  if (partner === "STEADFAST") return "bg-success";
  if (partner === "REDX") return "bg-danger";
  return "bg-navy";
}

function DeliveryArt() {
  return (
    <svg
      viewBox="0 0 180 84"
      aria-hidden="true"
      className="hidden h-20 w-40 shrink-0 sm:block"
    >
      <g fill="#dbeafe">
        <rect x="0" y="34" width="16" height="42" rx="2" />
        <rect x="18" y="46" width="12" height="30" rx="2" />
        <rect x="150" y="26" width="14" height="50" rx="2" />
        <rect x="166" y="40" width="12" height="36" rx="2" />
      </g>
      <g fill="#F4B400">
        <rect x="33" y="58" width="18" height="18" rx="2" />
        <rect x="51" y="66" width="11" height="10" rx="2" />
      </g>
      <rect x="62" y="32" width="62" height="32" rx="5" fill="#1F2937" />
      <rect x="124" y="42" width="26" height="22" rx="4" fill="#1F2937" />
      <rect x="128" y="46" width="15" height="10" rx="2" fill="#bfdbfe" />
      <rect x="66" y="50" width="54" height="9" rx="1.5" fill="#F4B400" />
      <text x="69" y="45" fill="#ffffff" fontSize="7.5" fontWeight="bold">
        TemoBay
      </text>
      <circle cx="82" cy="66" r="6" fill="#1F2937" />
      <circle cx="82" cy="66" r="2.4" fill="#D1D5DB" />
      <circle cx="138" cy="66" r="6" fill="#1F2937" />
      <circle cx="138" cy="66" r="2.4" fill="#D1D5DB" />
      <rect x="0" y="76" width="180" height="3" rx="1.5" fill="#D1D5DB" />
    </svg>
  );
}

export default async function OrderDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ placed?: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const { id } = await params;
  const { placed } = await searchParams;
  const order = await getOrderById(session.user.id, id);
  if (!order) notFound();

  // পেমেন্ট মেথডের লোগো (অ্যাডমিন প্যানেল থেকে আপলোড করা); অগ্রিম+COD হলে দুটিরই লোগো
  const paymentLogos = await getPaymentLogos();
  const methodLogos = (
    order.paymentMethod
      ? order.advanceRequired
        ? [order.paymentMethod, "COD"]
        : [order.paymentMethod]
      : []
  )
    .map((key) => paymentLogos[key])
    .filter((url): url is string => Boolean(url));

  const items = order.subOrders.flatMap((sub) => sub.items);
  const subOrderIds = order.subOrders.map((sub) => sub.id);
  const returnRequests = subOrderIds.length
    ? await prisma.returnRequest.findMany({
        where: { userId: session.user.id, orderId: { in: subOrderIds } },
        select: {
          id: true,
          orderItemId: true,
          status: true,
          reason: true,
          requestType: true,
          appealed: true,
          appealNote: true,
          adminDecision: true,
        },
        orderBy: { createdAt: "desc" },
      })
    : [];
  const returnItems = order.subOrders
    .filter((sub) => sub.status === "DELIVERED")
    .flatMap((sub) => sub.items.map((item) => ({ id: item.id, title: item.title })));
  const sellers = order.subOrders
    .map((sub) => sub.seller)
    .filter((seller): seller is NonNullable<typeof seller> => Boolean(seller));
  const shipments = order.subOrders
    .map((sub) => sub.shipment)
    .filter((shipment): shipment is NonNullable<typeof shipment> => Boolean(shipment));
  const history = [
    ...order.statusHistory,
    ...order.subOrders.flatMap((sub) => sub.statusHistory),
  ].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

  // কুরিয়ার API থেকে আসা আপডেট — সেলারের শিপিং মেটা থেকে পড়া হয়
  const sellerIds = Array.from(
    new Set(
      order.subOrders
        .map((sub) => sub.seller?.id)
        .filter((value): value is string => Boolean(value))
    )
  );
  const metaRows = sellerIds.length
    ? await prisma.siteSetting.findMany({
        where: { key: { in: sellerIds.map((sellerId) => sellerShippingKey(sellerId)) } },
      })
    : [];
  const courierEvents = order.subOrders
    .flatMap((sub) => {
      const sellerId = sub.seller?.id;
      if (!sellerId) return [];
      const row = metaRows.find((item) => item.key === sellerShippingKey(sellerId));
      const entries = normalizeSellerShippingMeta(row?.value).shipments[sub.id]?.history ?? [];
      return entries.map((entry) => ({ ...entry, orderNumber: sub.orderNumber }));
    })
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
    .slice(0, 10);

  const closed = isClosed(order.status);
  const stage = STAGE_BY_STATUS[order.status] ?? 0;
  const completedSteps = closed ? 0 : stage + 1;
  const banner = trackingBanner(order.status);
  // বাতিলের কারণ — সেলার/কাস্টমার যে নোট দিয়েছে, সেটি সাব-অর্ডারের হিস্ট্রিতে থাকে
  const cancelReason =
    order.status === "CANCELLED"
      ? order.subOrders
          .flatMap((sub) => sub.statusHistory)
          .filter((h) => h.toStatus === "CANCELLED" && h.note?.trim())
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0]
          ?.note?.trim() ?? null
      : null;
  const statusLabel = ORDER_STATUS_LABELS[order.status as OrderStatus] ?? order.status;
  const canCancel = ["PENDING", "CONFIRMED"].includes(order.status);

  const placedAt = order.createdAt;

  function timeOfStep(index: number) {
    if (index === 0) return placedAt;
    const match = history.find((entry) => STEPS[index].statuses.includes(entry.toStatus));
    return match?.createdAt ?? null;
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <PaymentSuccessCleaner />
      <BackButtonGuard />
      {placed === "1" && (
        <div className="mb-5 rounded-xl bg-success-soft px-4 py-3 text-sm text-success-hover">
          অর্ডার সফলভাবে সম্পন্ন হয়েছে! অর্ডার নম্বর: {order.orderNumber}
        </div>
      )}

      {/* হেডার */}
      <section className="relative overflow-hidden rounded-3xl bg-navy px-6 py-6 text-white shadow-sm sm:px-8">
        <span className="pointer-events-none absolute -right-12 -top-16 size-48 rounded-full bg-white/5" />
        <span className="pointer-events-none absolute -bottom-20 right-24 size-40 rounded-full bg-white/5" />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <span className="grid size-14 shrink-0 place-items-center rounded-full bg-white/10 ring-1 ring-white/25">
              <Package className="size-7" />
            </span>
            <div>
              <h1 className="text-2xl font-bold leading-tight">অর্ডার ডিটেইলস</h1>
              <p className="mt-1 text-xs text-white/70">
                অর্ডার #{order.orderNumber} • {formatDate(order.createdAt)}
              </p>
            </div>
          </div>
          <Link
            href="/account/orders"
            className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-semibold text-navy transition-opacity hover:opacity-90"
          >
            <ArrowLeft className="size-3.5" /> সব অর্ডার
          </Link>
        </div>
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          {/* ট্র্যাকিং */}
          <section className="overflow-hidden rounded-2xl border bg-card shadow-sm">
            <div className="flex items-center gap-3 bg-navy px-5 py-4 text-white">
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-white/10">
                <Truck className="size-5" />
              </span>
              <div className="min-w-0">
                <h2 className="text-sm font-bold">অর্ডার ট্র্যাকিং</h2>
                <p className="truncate text-[11px] text-white/70">{trackingHeadline(order.status)}</p>
              </div>
            </div>

            <div className="bg-[#eef6fd] px-4 py-6 sm:px-6">
              <div className="relative">
                <div className="absolute left-[12.5%] right-[12.5%] top-4 h-0.5 -translate-y-1/2 rounded-full bg-secondary-soft/70" />
                <div
                  className="absolute left-[12.5%] top-4 h-0.5 -translate-y-1/2 rounded-full bg-success"
                  style={{
                    width: `calc(75% * ${Math.max(0, completedSteps - 1) / (STEPS.length - 1)})`,
                  }}
                />
                <ol className="relative grid grid-cols-4">
                  {STEPS.map((step, index) => {
                    const done = index < completedSteps;
                    const time = timeOfStep(index);
                    return (
                      <li key={step.label} className="flex flex-col items-center text-center">
                        <span
                          className={
                            done
                              ? "grid size-8 place-items-center rounded-full bg-success text-white shadow-sm ring-4 ring-[#eef6fd]"
                              : "grid size-8 place-items-center rounded-full border-2 border-border bg-white text-disabled-foreground ring-4 ring-[#eef6fd]"
                          }
                        >
                          {done ? (
                            <Check className="size-4" strokeWidth={3} />
                          ) : index === STEPS.length - 1 ? (
                            <Truck className="size-4" />
                          ) : (
                            <span className="size-2 rounded-full bg-current" />
                          )}
                        </span>
                        <p
                          className={`mt-2 text-[11px] font-bold leading-tight ${
                            done ? "text-navy" : "text-disabled-foreground"
                          }`}
                        >
                          {step.label}
                        </p>
                        <p className="mt-1 text-[10px] leading-tight text-muted-foreground">
                          {time ? formatStepDate(time) : "—"}
                        </p>
                      </li>
                    );
                  })}
                </ol>
              </div>

              <div
                className={`mt-6 flex items-center gap-3 rounded-xl border px-4 py-3 ${banner.tone.box}`}
              >
                <span className={`grid size-8 shrink-0 place-items-center rounded-full ${banner.tone.icon}`}>
                  <Check className="size-4" strokeWidth={3} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className={`text-xs font-bold ${banner.tone.title}`}>{banner.title}</p>
                  <p className={`text-[11px] leading-snug ${banner.tone.text}`}>
                    {cancelReason ? `কারণ: ${cancelReason}` : banner.text}
                  </p>
                </div>
                {banner.emoji && <span className="text-2xl">{banner.emoji}</span>}
              </div>

              {canCancel && (
                <div className="mt-3 flex justify-end">
                  <CancelOrderButton orderId={order.id} />
                </div>
              )}

              {courierEvents.length > 0 && (
                <details className="mt-4 text-[11px] text-muted-foreground" open>
                  <summary className="cursor-pointer font-semibold text-navy/70">
                    কুরিয়ার আপডেট
                  </summary>
                  <ol className="mt-2 space-y-1.5">
                    {courierEvents.map((entry, index) => (
                      <li
                        key={`${entry.at}-${index}`}
                        className="flex items-start justify-between gap-3 border-b border-dashed pb-1.5 last:border-0"
                      >
                        <span>
                          <span className="font-semibold text-foreground">
                            {SHIPMENT_STATUS_LABELS[entry.status] ?? entry.status}
                          </span>{" "}
                          — {entry.note}
                        </span>
                        <span className="shrink-0 text-muted-foreground/70">
                          {formatStepDate(entry.at)}
                        </span>
                      </li>
                    ))}
                  </ol>
                </details>
              )}

              {history.length > 0 && (
                <details className="mt-4 text-[11px] text-muted-foreground">
                  <summary className="cursor-pointer font-semibold text-navy/70">
                    স্ট্যাটাস হিস্টরি
                  </summary>
                  <ul className="mt-2 space-y-1">
                    {history.map((entry) => (
                      <li key={entry.id} className="flex items-center justify-between gap-3">
                        <span>
                          {entry.fromStatus
                            ? `${ORDER_STATUS_LABELS[entry.fromStatus as OrderStatus] ?? entry.fromStatus} → `
                            : ""}
                          <span className="font-semibold text-foreground">
                            {ORDER_STATUS_LABELS[entry.toStatus as OrderStatus] ?? entry.toStatus}
                          </span>
                          {entry.note ? ` — ${entry.note}` : ""}
                        </span>
                        <span className="shrink-0 text-muted-foreground/70">
                          {formatStepDate(entry.createdAt)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </div>
          </section>

          {/* সেলার ও কুরিয়ার */}
          <section className="overflow-hidden rounded-2xl border bg-card shadow-sm">
            <div className="flex items-center gap-2 border-b px-5 py-4">
              <Store className="size-4 text-navy" />
              <h2 className="text-sm font-bold">সেলার ও কুরিয়ার তথ্য</h2>
            </div>
            <div className="grid divide-y sm:grid-cols-2 sm:divide-x sm:divide-y-0">
              <div className="space-y-4 p-5">
                <p className="text-xs font-bold text-navy">সেলার তথ্য</p>
                {sellers.length === 0 && (
                  <p className="text-xs text-muted-foreground">সেলারের তথ্য পাওয়া যায়নি</p>
                )}
                {sellers.map((seller, index) => (
                  <div key={seller.id} className="flex items-center gap-3">
                    <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-full border bg-muted text-sm font-bold text-navy">
                      {seller.shop?.logoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={seller.shop.logoUrl} alt="" className="size-full object-cover" />
                      ) : (
                        (seller.shop?.name ?? "T").charAt(0)
                      )}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-semibold">
                          {seller.shop?.name ?? `সেলার ${index + 1}`}
                        </p>
                        {seller.verifiedAt && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-info-soft px-1.5 py-0.5 text-[9px] font-semibold text-info-hover ring-1 ring-info/30">
                            <ShieldCheck className="size-2.5" /> ভেরিফাইড সেলার
                          </span>
                        )}
                      </div>
                      {seller.user?.phone && (
                        <p className="mt-1 flex items-center gap-1 text-[11px] text-muted-foreground">
                          <Phone className="size-3" /> {seller.user.phone}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-4 p-5">
                <p className="text-xs font-bold text-navy">কুরিয়ার তথ্য</p>
                {shipments.length === 0 && (
                  <p className="text-xs text-muted-foreground">এখনও কুরিয়ারে পাঠানো হয়নি</p>
                )}
                {shipments.map((shipment) => {
                  const partner = shipment.partner;
                  return (
                    <div key={shipment.id} className="flex items-center gap-3">
                      {partner === "REDX" ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src="/logos/redx.png"
                        alt="RedX"
                        className="size-11 shrink-0 rounded-lg object-cover"
                      />
                    ) : (
                      <span
                        className={`grid size-11 shrink-0 place-items-center rounded-full text-sm font-bold text-white ${courierTone(partner)}`}
                      >
                        {(COURIER_LABELS[partner ?? ""] ?? partner ?? "T").charAt(0)}
                      </span>
                    )}
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">
                          {partner ? (COURIER_LABELS[partner] ?? partner) : "TemoBay"}
                        </p>
                        <p className="mt-1 text-[11px] text-muted-foreground">
                          ট্র্যাকিং নম্বর:{" "}
                          <span className="font-mono font-semibold text-foreground">
                            {shipment.trackingCode ?? "—"}
                          </span>{" "}
                          ({SHIPMENT_STATUS_LABELS[shipment.status] ?? shipment.status})
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        </div>

        <div className="space-y-6">
          {/* অর্ডার সামারি */}
          <section className="overflow-hidden rounded-2xl border bg-card shadow-sm">
            <div className="flex items-center gap-2 bg-navy px-5 py-4 text-white">
              <ClipboardList className="size-4" />
              <h2 className="text-sm font-bold">অর্ডার সামারি</h2>
            </div>
            <div className="p-5">
              <ul className="space-y-3">
                {items.map((item) => (
                  <li key={item.id} className="flex items-center gap-3">
                    <Link
                      href={`/products/${item.product.slug}`}
                      className="block size-14 shrink-0 overflow-hidden rounded-lg border bg-muted"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.product.images[0]?.url ?? "/placeholder.svg"}
                        alt=""
                        className="size-full object-cover"
                      />
                    </Link>
                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/products/${item.product.slug}`}
                        className="line-clamp-2 text-xs font-semibold hover:text-primary"
                      >
                        {item.title}
                      </Link>
                      <p className="mt-0.5 text-[10px] text-muted-foreground">
                        {item.variantName ? `${item.variantName} · ` : ""}পরিমাণ: {item.quantity}
                      </p>
                    </div>
                    <p className="shrink-0 text-xs font-bold">
                      {formatBDT(Number(item.price) * item.quantity)}
                    </p>
                  </li>
                ))}
                {items.length === 0 && (
                  <li className="text-xs text-muted-foreground">কোনো প্রোডাক্ট নেই</li>
                )}
              </ul>

              <div className="mt-4 space-y-2 border-t pt-4 text-xs">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">সাবটোটাল</span>
                  <span className="font-medium">{formatBDT(order.subtotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">ডেলিভারি চার্জ</span>
                  <span className="font-medium">{formatBDT(order.shippingCharge)}</span>
                </div>
                {Number(order.discount) > 0 && (
                  <div className="flex justify-between text-success">
                    <span>ডিসকাউন্ট {order.couponCode && `(${order.couponCode})`}</span>
                    <span className="font-medium">-{formatBDT(order.discount)}</span>
                  </div>
                )}
                <div className="flex items-center justify-between border-t pt-3">
                  <span className="text-sm font-bold">সর্বমোট</span>
                  <span className="text-xl font-extrabold text-price">
                    {formatBDT(order.total ?? 0)}
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* অর্ডার ইনফরমেশন */}
          <section className="overflow-hidden rounded-2xl border bg-card shadow-sm">
            <div className="flex items-center gap-2 bg-navy px-5 py-4 text-white">
              <ClipboardList className="size-4" />
              <h2 className="text-sm font-bold">অর্ডার ইনফরমেশন</h2>
            </div>
            <dl className="divide-y px-5 text-xs">
              <div className="flex items-center justify-between gap-3 py-3">
                <dt className="text-muted-foreground">অর্ডার আইডি</dt>
                <dd className="font-mono font-semibold">#{order.orderNumber}</dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-3">
                <dt className="text-muted-foreground">অর্ডার তারিখ</dt>
                <dd className="text-right font-medium">{formatDate(order.createdAt)}</dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-3">
                <dt className="text-muted-foreground">পেমেন্ট মেথড</dt>
                <dd className="flex items-center gap-1.5 font-medium">
                  {methodLogos.length > 0 ? (
                    <span className="flex shrink-0 items-center gap-1">
                      {methodLogos.map((url) => (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          key={url}
                          src={url}
                          alt=""
                          className="h-4 w-auto max-w-12 rounded-sm object-contain"
                        />
                      ))}
                    </span>
                  ) : (
                    <Banknote className="size-3.5 text-muted-foreground" />
                  )}
                  {order.paymentMethod
                    ? (PAYMENT_METHOD_LABELS[order.paymentMethod] ?? order.paymentMethod)
                    : "—"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-3">
                <dt className="text-muted-foreground">অর্ডার স্ট্যাটাস</dt>
                <dd>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                      order.status === "DELIVERED"
                        ? "bg-success-soft text-success-hover"
                        : closed
                          ? "bg-danger-soft text-danger"
                          : "bg-primary text-warning-hover"
                    }`}
                  >
                    {statusLabel}
                  </span>
                </dd>
              </div>
            </dl>
          </section>
        </div>
      </div>

      <OrderReturnsPanel items={returnItems} requests={returnRequests} />

      {/* সহায়তা */}
      <section className="mt-6 flex flex-wrap items-center gap-4 rounded-2xl border border-info/30 bg-[#eef6fd] px-5 py-4">
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-white text-navy shadow-sm">
          <Headset className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-bold text-navy">সাহায্য দরকার?</h2>
          <p className="text-[11px] text-muted-foreground">
            কোনো প্রশ্ন থাকলে নির্দ্বিধায় আমাদের সাথে যোগাযোগ করুন।
          </p>
        </div>
        <Link
          href="/#contact"
          className="inline-flex items-center gap-2 rounded-full bg-navy px-5 py-2.5 text-xs font-semibold text-white transition-opacity hover:opacity-90"
        >
          <MessageCircle className="size-4" /> সাপোর্টে যোগাযোগ
        </Link>
        <DeliveryArt />
      </section>
    </div>
  );
}
