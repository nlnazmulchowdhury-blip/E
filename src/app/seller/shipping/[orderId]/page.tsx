import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { ReactNode } from "react";
import {
  ArrowLeft,
  BadgeCheck,
  CalendarDays,
  Check,
  CheckCircle2,
  CircleCheckBig,
  CircleX,
  Clock3,
  Hash,
  Info,
  MapPin,
  MessageSquareText,
  Package,
  PackageCheck,
  Phone,
  Receipt,
  ShoppingBag,
  StickyNote,
  Truck,
  User as UserIcon,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { auth } from "@/auth";
import { getLocale, getTranslations } from "next-intl/server";
import { prisma } from "@/lib/prisma";
import { resolveSellerProfile } from "@/lib/seller-context";
import { formatBDT, formatDate, dateLocaleFor } from "@/lib/format";
import { ORDER_FLOW, sellerNextStatuses } from "@/lib/order-status";
import { courierLabel, type ShipmentStatus } from "@/lib/shipping";
import { getDeliveryCouriers } from "@/lib/delivery-couriers";
import { getSellerShippingMeta } from "@/lib/seller-shipping";
import { getPaymentLogos } from "@/lib/site-settings";
import { updateOrderStatusAction } from "@/lib/actions/orders";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CancelOrderButton } from "@/components/seller/cancel-order-button";
import { ImageLightbox } from "@/components/shared/image-lightbox";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

// অর্ডারের প্রতিটি ধাপের নিজস্ব আইকন — বর্তমান ধাপটি বোঝাতে ব্যবহার হয়
const STEP_ICONS: Record<(typeof ORDER_FLOW)[number], LucideIcon> = {
  PENDING: Clock3,
  CONFIRMED: BadgeCheck,
  PROCESSING: Package,
  PACKED: PackageCheck,
  SHIPPED: Truck,
  DELIVERED: CircleCheckBig,
};

function CardHeader({
  icon: Icon,
  title,
  action,
}: {
  icon: LucideIcon;
  title: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-b px-5 py-3.5">
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
          <Icon className="size-4" />
        </span>
        <h2 className="truncate text-sm font-semibold">{title}</h2>
      </div>
      {action}
    </div>
  );
}

// প্রোডাক্টের কালার/সাইজ অনুযায়ী অপশন ইমেজ, না থাকলে প্রথম ইমেজ
function productImage(item: {
  color: string | null;
  size: string | null;
  product: { optionImages?: unknown; images?: { url: string }[] } | null;
}) {
  const map = (item.product?.optionImages ?? null) as {
    colors?: Record<string, string>;
    sizes?: Record<string, string>;
  } | null;
  return (
    (item.color && map?.colors?.[item.color]) ||
    (item.size && map?.sizes?.[item.size]) ||
    item.product?.images?.[0]?.url ||
    "/placeholder.svg"
  );
}

export async function generateMetadata() {
  const t = await getTranslations("SellerOrderDetail");
  return { title: t("title") };
}

export default async function SellerShippingDetailPage({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  const { orderId } = await params;
  const t = await getTranslations("SellerOrderDetail");
  const tSeller = await getTranslations("Seller");
  const tShipment = await getTranslations("ShipmentStatus");
  const tAction = await getTranslations("OrderAction");
  const dateLocale = dateLocaleFor(await getLocale());
  const tOrderStatus = await getTranslations("OrderStatus");
  const tMethod = await getTranslations("PaymentMethodName");
  const tPayStatus = await getTranslations("PaymentStatus");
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
          advanceRequired: true,
          advancePaymentAmount: true,
          codAmount: true,
        },
      },
      statusHistory: { orderBy: { createdAt: "desc" } },
      commissions: { select: { rate: true, amount: true } },
    },
  });
  if (!order || !order.parentId) notFound();

  const [couriers, meta, paymentLogos] = await Promise.all([
    getDeliveryCouriers(),
    getSellerShippingMeta(profile.id),
    getPaymentLogos(),
  ]);

  const nextStatuses = sellerNextStatuses(order.status);
  const shipment = order.shipment;
  const timeline = [...(meta.shipments[order.id]?.history ?? [])].sort(
    (a, b) => Date.parse(b.at) - Date.parse(a.at)
  );

  const statusInFlow = ORDER_FLOW.includes(order.status as (typeof ORDER_FLOW)[number]);
  const flowIndex = statusInFlow
    ? ORDER_FLOW.indexOf(order.status as (typeof ORDER_FLOW)[number])
    : -1;
  // বাতিল/ফেরত অর্ডারেও কোন ধাপ পর্যন্ত পৌঁছেছিল তা হিস্ট্রি থেকে বের করা হয়
  const historyReached = order.statusHistory.reduce(
    (max, entry) =>
      Math.max(max, ORDER_FLOW.indexOf(entry.toStatus as (typeof ORDER_FLOW)[number])),
    -1
  );
  const reachedIndex = statusInFlow ? flowIndex : Math.max(0, historyReached);

  const statusLabel = tOrderStatus.has(order.status) ? tOrderStatus(order.status) : order.status;
  const isClosed =
    order.status === "CANCELLED" || order.status === "RETURNED" || order.status === "REFUNDED";
  const isDelivered = order.status === "DELIVERED";
  const tone: "done" | "closed" | "progress" = isClosed ? "closed" : isDelivered ? "done" : "progress";

  const paymentKey = (order.parent?.paymentMethod ?? order.paymentMethod ?? "") as string;
  const paymentMethodLabel = paymentKey
    ? tMethod.has(paymentKey)
      ? tMethod(paymentKey)
      : t("paymentUnknown")
    : t("paymentUnknown");
  const paymentStatusKey = (order.parent?.paymentStatus ?? order.paymentStatus ?? "") as string;
  const paymentStatusLabel = paymentStatusKey
    ? tPayStatus.has(paymentStatusKey)
      ? tPayStatus(paymentStatusKey)
      : paymentStatusKey
    : "—";
  const paid = (order.parent?.paymentStatus ?? order.paymentStatus) === "PAID";

  const shippingCharge = Number(order.parent?.shippingCharge ?? 0);
  const discount = Number(order.discount ?? 0);
  const total = Number(
    order.parent?.total ?? Number(order.subtotal) - discount + shippingCharge
  );
  const weightCharge = total - Number(order.subtotal) - shippingCharge + discount;
  // অগ্রিম পরিশোধিত ডেলিভারি চার্জ ইনভয়েস টোটাল থেকে বাদ যায়
  const advancePaid = order.parent?.advanceRequired
    ? Number(order.parent?.advancePaymentAmount ?? shippingCharge)
    : 0;
  const invoiceTotal = Math.max(0, total - advancePaid);
  // প্ল্যাটফর্ম কমিশন — চেকআউটে তৈরি রেকর্ড থেকে; না থাকলে সেলারের হার দিয়ে হিসাব
  const commissionRate = order.commissions.length
    ? Number(order.commissions[0].rate)
    : Number(profile.commissionRate);
  const commissionAmount = order.commissions.length
    ? order.commissions.reduce((sum, row) => sum + Number(row.amount), 0)
    : (Number(order.subtotal) * commissionRate) / 100;
  const sellerPayout = Math.max(0, Number(order.subtotal) - commissionAmount);
  // পেমেন্ট মেথডের লোগো (অ্যাডমিন প্যানেল থেকে আপলোড করা); অগ্রিম+COD হলে দুটিরই লোগো
  const methodLogos = (advancePaid > 0 ? [paymentKey, "COD"] : [paymentKey])
    .map((key) => paymentLogos[key])
    .filter((url): url is string => Boolean(url));

  // প্রতিটি ধাপ কবে হয়েছে — স্ট্যাটাস হিস্ট্রি থেকে
  const stepTimes: Record<string, string> = {};
  for (const entry of [...order.statusHistory].reverse()) {
    if (!stepTimes[entry.toStatus]) stepTimes[entry.toStatus] = entry.createdAt.toISOString();
  }
  stepTimes["PENDING"] = order.createdAt.toISOString();

  const shortDateFmt = new Intl.DateTimeFormat(dateLocale, { day: "numeric", month: "short" });
  const shortTimeFmt = new Intl.DateTimeFormat(dateLocale, { hour: "numeric", minute: "2-digit" });

  const totalQty = order.items.reduce((sum, item) => sum + item.quantity, 0);
  const customerName = order.user?.name ?? order.parent?.shippingName ?? tSeller("customer");
  const customerPhone = order.user?.phone ?? order.parent?.shippingPhone ?? null;
  const address = order.parent?.shippingAddress ?? order.shippingAddress ?? "—";
  const addressParts = address.split(",").map((part) => part.trim()).filter(Boolean);
  const area =
    addressParts.length >= 2
      ? `${addressParts[addressParts.length - 2]}, ${addressParts[addressParts.length - 1]}`
      : address;
  const customerNote = order.parent?.note ?? null;
  const sellerNote = order.note && order.note !== customerNote ? order.note : null;

  const heroTone = {
    done: { pill: "bg-success/15 text-success ring-success/30", dot: "bg-success" },
    closed: { pill: "bg-danger/15 text-danger ring-danger/30", dot: "bg-danger" },
    progress: { pill: "bg-primary/15 text-primary ring-primary/30", dot: "bg-primary" },
  }[tone];

  const stripTone = {
    done: {
      box: "border-success/30 bg-success-soft",
      icon: "bg-success-soft text-success-hover",
      label: "text-success-hover/80",
      text: "text-success-hover",
      sub: "text-success-hover",
    },
    closed: {
      box: "border-danger/30 bg-danger-soft",
      icon: "bg-danger-soft text-danger-hover",
      label: "text-danger-hover/80",
      text: "text-danger-hover",
      sub: "text-danger-hover",
    },
    progress: {
      box: "border-warning/30",
      icon: "bg-warning/20 text-warning-hover",
      label: "text-warning-hover/80",
      text: "text-warning-hover",
      sub: "text-warning-hover",
    },
  }[tone];

  const stripMessage = isClosed
    ? t("statusCancelled")
    : isDelivered
      ? t("statusDone")
      : t("statusInProgress");

  return (
    <div className="mx-auto max-w-5xl space-y-5 pb-10">
      <Button asChild variant="ghost" size="sm" className="-ml-2 w-fit">
        <Link href="/seller/shipping">
          <ArrowLeft className="size-4" />
          {t("back")}
        </Link>
      </Button>

      {/* হেডার — নেভি হিরো */}
      <section className="relative overflow-hidden rounded-2xl bg-navy px-5 py-5 text-white shadow-sm sm:px-6 sm:py-6">
        <span className="pointer-events-none absolute -right-16 -top-24 size-56 rounded-full border border-white/10" />
        <span className="pointer-events-none absolute -right-6 -top-12 size-36 rounded-full bg-white/5" />
        <span className="pointer-events-none absolute -bottom-16 left-1/3 size-40 rounded-full bg-white/[0.04]" />
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 items-start gap-4">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-white/10 ring-1 ring-white/15">
              <ShoppingBag className="size-6 text-primary" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold leading-tight sm:text-2xl">{t("heading")}</h1>
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1",
                    heroTone.pill
                  )}
                >
                  <span className={cn("size-1.5 rounded-full", heroTone.dot)} />
                  {statusLabel}
                </span>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-white/70 sm:text-[13px]">
                <span className="inline-flex items-center gap-1.5 font-medium text-white/90">
                  <Hash className="size-3.5 text-white/60" />
                  {order.orderNumber}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CalendarDays className="size-3.5 text-white/60" />
                  {formatDate(order.createdAt, dateLocale)}
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 sm:gap-3 lg:min-w-[340px]">
            <div className="min-w-0 rounded-xl bg-white/[0.08] px-3 py-2.5 ring-1 ring-white/10">
              <p className="truncate text-[10px] font-medium text-white/60">{t("totalAmount")}</p>
              <p className="mt-0.5 truncate text-sm font-bold text-primary sm:text-base">
                {formatBDT(invoiceTotal)}
              </p>
            </div>
            <div className="min-w-0 rounded-xl bg-white/[0.08] px-3 py-2.5 ring-1 ring-white/10">
              <p className="truncate text-[10px] font-medium text-white/60">{t("totalItems")}</p>
              <p className="mt-0.5 truncate text-sm font-bold sm:text-base">
                {t("pieces", { count: totalQty })}
              </p>
            </div>
            <div className="min-w-0 rounded-xl bg-white/[0.08] px-3 py-2.5 ring-1 ring-white/10">
              <p className="truncate text-[10px] font-medium text-white/60">{t("paymentLabel")}</p>
              <p className="mt-0.5 truncate text-sm font-bold sm:text-base">{paymentStatusLabel}</p>
            </div>
          </div>
        </div>
      </section>

      {/* ধাপ — ডেলিভারি ট্র্যাকিং */}
      <section className="overflow-hidden rounded-2xl border bg-card shadow-sm">
        <CardHeader icon={Truck} title={t("deliveryTracking")} />
        <div className="px-5 py-6 sm:px-6">
          <ol className="flex flex-col sm:grid sm:grid-cols-6">
            {ORDER_FLOW.map((step, index) => {
              // ডেলিভারি সম্পন্ন হলে শেষ ধাপটিও সবুজ টিক হিসেবে দেখানো হয়
              const isCurrent = statusInFlow && index === flowIndex && !isDelivered;
              const isDone = !isCurrent && index <= reachedIndex;
              const isLast = index === ORDER_FLOW.length - 1;
              const nextActive = index + 1 <= reachedIndex;
              const StepIcon = STEP_ICONS[step];
              const time = stepTimes[step] ?? null;
              return (
                <li
                  key={step}
                  className="relative flex items-start gap-3 pb-6 last:pb-0 sm:flex-col sm:items-center sm:gap-0 sm:px-1 sm:pb-0 sm:text-center"
                >
                  {!isLast && (
                    <>
                      {/* মোবাইল: উল্লম্ব সংযোগ রেখা */}
                      <span
                        aria-hidden="true"
                        className={cn(
                          "absolute left-4 top-8 h-[calc(100%-2rem)] w-0.5 -translate-x-1/2 rounded-full sm:hidden",
                          nextActive ? "bg-success" : "bg-border"
                        )}
                      />
                      {/* ডেস্কটপ: অনুভূমিক সংযোগ রেখা */}
                      <span
                        aria-hidden="true"
                        className={cn(
                          "absolute left-1/2 top-4 hidden h-0.5 w-full -translate-y-1/2 rounded-full sm:block",
                          nextActive ? "bg-success" : "bg-border"
                        )}
                      />
                    </>
                  )}
                  <span
                    className={cn(
                      "relative z-10 grid size-8 shrink-0 place-items-center rounded-full transition-colors",
                      isDone && "bg-success text-white ring-4 ring-success/15",
                      isCurrent && "bg-primary text-warning-hover ring-4 ring-primary/25",
                      !isDone &&
                        !isCurrent &&
                        "border-2 border-dashed border-border bg-card text-muted-foreground/70"
                    )}
                  >
                    {isDone ? (
                      <Check className="size-4" strokeWidth={3} />
                    ) : (
                      <StepIcon className="size-4" />
                    )}
                  </span>
                  <div className="min-w-0 sm:pt-2.5">
                    <p
                      className={cn(
                        "text-xs font-semibold leading-tight sm:text-[13px]",
                        isCurrent
                          ? "text-foreground"
                          : isDone
                            ? "text-foreground/90"
                            : "text-muted-foreground"
                      )}
                    >
                      {tOrderStatus(step)}
                    </p>
                    <p className="mt-1 min-h-4 text-[10px] leading-tight text-muted-foreground sm:text-[11px]">
                      {time ? (
                        <>
                          <span className="block">{shortDateFmt.format(new Date(time))}</span>
                          <span className="block text-[10px] text-muted-foreground/80">
                            {shortTimeFmt.format(new Date(time))}
                          </span>
                        </>
                      ) : null}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>

          <div
            className={cn(
              "mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3",
              stripTone.box
            )}
          >
            <div className="flex items-center gap-3">
              <span
                className={cn(
                  "grid size-9 shrink-0 place-items-center rounded-full",
                  stripTone.icon
                )}
              >
                {tone === "done" ? (
                  <CheckCircle2 className="size-4" />
                ) : tone === "closed" ? (
                  <CircleX className="size-4" />
                ) : (
                  <Clock3 className="size-4" />
                )}
              </span>
              <div>
                <p className={cn("text-[11px] font-medium", stripTone.label)}>
                  {t("currentStatusLabel")}
                </p>
                <p className={cn("text-sm font-semibold leading-tight", stripTone.text)}>
                  {statusLabel}
                </p>
              </div>
            </div>
            <p className={cn("text-xs font-medium", stripTone.sub)}>{stripMessage}</p>
          </div>
        </div>
      </section>

      {/* মূল কনটেন্ট — দুই কলাম */}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-start">
        {/* বাম কলাম — প্যাকেজ ও সারসংক্ষেপ */}
        <div className="space-y-5">
          <section className="overflow-hidden rounded-2xl border bg-card shadow-sm">
            <CardHeader
              icon={Package}
              title={t("packageDetails")}
              action={
                <span className="shrink-0 rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                  {tSeller("itemsCount", { count: totalQty })}
                </span>
              }
            />
            <div className="divide-y">
              {order.items.map((item) => {
                const unitPrice = Number(item.price);
                const lineTotal = unitPrice * item.quantity;
                return (
                  <div key={item.id} className="flex items-start gap-3.5 px-5 py-4">
                    <div className="size-16 shrink-0 overflow-hidden rounded-xl border bg-muted sm:size-[68px]">
                      <ImageLightbox
                        src={productImage(item)}
                        alt={item.title}
                        className="block size-full"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-sm font-semibold leading-snug">
                        {item.title}
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        {item.size && (
                          <span className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                            {t("size", { value: item.size })}
                          </span>
                        )}
                        {item.color && (
                          <span className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                            {t("color", { value: item.color })}
                          </span>
                        )}
                        {!item.size && !item.color && item.variantName && (
                          <span className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                            {item.variantName}
                          </span>
                        )}
                      </div>
                      {item.quantity > 1 && (
                        <p className="mt-1.5 text-[11px] text-muted-foreground">
                          {formatBDT(unitPrice)} × {item.quantity}
                        </p>
                      )}
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1.5">
                      <span className="text-sm font-bold">{formatBDT(lineTotal)}</span>
                      <span className="rounded-full bg-success-soft px-2.5 py-0.5 text-[11px] font-semibold text-success-hover ring-1 ring-success/30">
                        {t("quantityPieces", { count: item.quantity })}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
            {customerNote && (
              <div className="border-t px-5 py-4">
                <div className="rounded-xl border border-info/30 bg-info-soft/80 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="flex items-center gap-1.5 text-xs font-semibold text-info-hover">
                      <MessageSquareText className="size-3.5" />
                      {t("customerRequest")}
                    </p>
                    <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[10px] font-medium text-info-hover ring-1 ring-info/30">
                      {t("customerMessage")}
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-info-hover">
                    &ldquo;{customerNote}&rdquo;
                  </p>
                </div>
              </div>
            )}
          </section>

          <section className="overflow-hidden rounded-2xl border bg-card shadow-sm">
            <CardHeader icon={Receipt} title={t("orderSummary")} />
            <div className="p-5">
              <dl className="space-y-3 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">{t("itemsTotal")}</dt>
                  <dd className="font-medium">{formatBDT(Number(order.subtotal))}</dd>
                </div>
                {discount > 0 && (
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-muted-foreground">{t("discount")}</dt>
                    <dd className="font-medium text-success">- {formatBDT(discount)}</dd>
                  </div>
                )}
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">{t("deliveryCharge")}</dt>
                  <dd className="font-medium">{formatBDT(shippingCharge)}</dd>
                </div>
                {weightCharge > 0 && (
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-muted-foreground">{t("weightCharge")}</dt>
                    <dd className="font-medium">{formatBDT(weightCharge)}</dd>
                  </div>
                )}
                {advancePaid > 0 && (
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-muted-foreground">{t("advancePaid")}</dt>
                    <dd className="font-medium text-success">- {formatBDT(advancePaid)}</dd>
                  </div>
                )}
              </dl>

              <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-primary/40 px-4 py-3">
                <span className="text-sm font-semibold text-foreground">{t("totalAmount")}</span>
                <span className="text-lg font-bold leading-none text-foreground">
                  {formatBDT(invoiceTotal)}
                </span>
              </div>

              <dl className="mt-3 space-y-2 rounded-xl bg-muted/50 px-4 py-3 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">
                    {t("commission", { rate: commissionRate })}
                  </dt>
                  <dd className="font-medium text-danger">- {formatBDT(commissionAmount)}</dd>
                </div>
                <div className="flex items-center justify-between gap-3 border-t pt-2">
                  <dt className="font-semibold">{t("sellerPayout")}</dt>
                  <dd className="font-bold text-success-hover">{formatBDT(sellerPayout)}</dd>
                </div>
              </dl>

              <div className="mt-4 space-y-3 rounded-xl bg-muted/50 p-4 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-muted-foreground">{t("paymentMethod")}</span>
                  <span className="flex items-center gap-1.5 text-right font-medium">
                    {methodLogos.length > 0 ? (
                      <span className="flex shrink-0 items-center gap-1">
                        {methodLogos.map((url) => (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            key={url}
                            src={url}
                            alt=""
                            className="h-5 w-auto max-w-14 rounded-sm object-contain"
                          />
                        ))}
                      </span>
                    ) : (
                      <span className="flex size-5 shrink-0 items-center justify-center rounded bg-secondary text-[10px] font-bold text-white">
                        ৳
                      </span>
                    )}
                    {advancePaid > 0
                      ? t("methodWithCod", { method: paymentMethodLabel })
                      : paymentMethodLabel}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-muted-foreground">{t("paymentStatus")}</span>
                  <span
                    className={cn(
                      "flex items-center gap-1.5 text-right font-medium",
                      paid ? "text-success" : "text-warning-hover"
                    )}
                  >
                    {paid ? (
                      <CheckCircle2 className="size-4 shrink-0" />
                    ) : (
                      <Clock3 className="size-4 shrink-0" />
                    )}
                    {advancePaid > 0 ? t("advancePaidCodDue") : paymentStatusLabel}
                  </span>
                </div>
                {advancePaid > 0 && (
                  <div className="flex items-center justify-between gap-3 border-t border-border/70 pt-3">
                    <span className="text-muted-foreground">{t("codDue")}</span>
                    <span className="font-semibold text-warning-hover">{formatBDT(invoiceTotal)}</span>
                  </div>
                )}
              </div>
            </div>
          </section>
        </div>

        {/* ডান কলাম — কাস্টমার, ট্র্যাকিং, নোট, অ্যাকশন */}
        <div className="space-y-5">
          <section className="overflow-hidden rounded-2xl border bg-card shadow-sm">
            <CardHeader icon={UserIcon} title={t("customerInfo")} />
            <div className="space-y-4 p-5">
              <div className="flex items-center gap-3">
                <span className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-full bg-primary/10 text-primary ring-2 ring-primary/15">
                  {order.user?.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={order.user.avatarUrl}
                      alt={customerName}
                      className="size-full object-cover"
                    />
                  ) : (
                    <UserIcon className="size-5" />
                  )}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{customerName}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {order.user ? t("registeredCustomer") : t("guestCustomer")}
                  </p>
                </div>
              </div>
              <div className="space-y-2.5 rounded-xl bg-muted/50 p-3.5 text-sm">
                <div className="flex items-center gap-2.5">
                  <Phone className="size-3.5 shrink-0 text-muted-foreground" />
                  {customerPhone ? (
                    <a
                      href={`tel:${customerPhone}`}
                      className="font-medium transition-colors hover:text-primary"
                    >
                      {customerPhone}
                    </a>
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </div>
                <div className="flex items-start gap-2.5">
                  <MapPin className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                  <p className="leading-relaxed text-muted-foreground">{address}</p>
                </div>
              </div>
            </div>
          </section>

          <section className="overflow-hidden rounded-2xl border bg-card shadow-sm">
            <CardHeader icon={Truck} title={t("deliveryTracking")} />
            <div className="space-y-4 p-5">
              <div className="flex items-center gap-3 rounded-xl border bg-muted/30 p-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-card text-xs font-bold text-primary shadow-sm ring-1 ring-border">
                  {shipment
                    ? courierLabel(shipment.partner, couriers).slice(0, 3).toUpperCase()
                    : "—"}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] text-muted-foreground">{t("courier")}</p>
                  <p className="truncate text-sm font-semibold">
                    {shipment ? courierLabel(shipment.partner, couriers) : t("courierNotSet")}
                  </p>
                </div>
                {shipment && (
                  <span className="shrink-0 rounded-full bg-info-soft px-2 py-0.5 text-[10px] font-semibold text-info-hover ring-1 ring-info/30">
                    {t("live")}
                  </span>
                )}
              </div>

              <dl className="space-y-2.5 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">{t("trackingNumber")}</dt>
                  <dd className="font-mono text-xs font-medium">
                    {shipment?.trackingCode ?? shipment?.parcelId ?? "—"}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="shrink-0 text-muted-foreground">{t("deliveryArea")}</dt>
                  <dd className="text-right font-medium">{area}</dd>
                </div>
                {shipment && (
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-muted-foreground">{t("status")}</dt>
                    <dd>
                      <Badge variant="secondary">
                        {tShipment.has(shipment.status as ShipmentStatus)
                          ? tShipment(shipment.status as ShipmentStatus)
                          : shipment.status}
                      </Badge>
                    </dd>
                  </div>
                )}
              </dl>

              <div className="flex gap-2">
                <Button asChild size="sm" className="h-9 flex-1 rounded-lg font-semibold">
                  <Link href={`/seller/shipping/track/${order.id}`}>{t("viewTracking")}</Link>
                </Button>
                <Button asChild size="sm" variant="outline" className="h-9 flex-1 rounded-lg">
                  <Link href={`/seller/shipping?orderId=${order.id}`}>{t("sendToCourier")}</Link>
                </Button>
              </div>

              {timeline.length > 0 && (
                <div className="border-t pt-4">
                  <p className="mb-3 text-[11px] font-semibold text-muted-foreground">
                    {t("latestUpdates")}
                  </p>
                  <ol className="space-y-3">
                    {timeline.slice(0, 3).map((entry, index) => (
                      <li key={`${entry.at}-${index}`} className="flex gap-2.5">
                        <span
                          className={cn(
                            "mt-1.5 size-2 shrink-0 rounded-full",
                            index === 0 ? "bg-primary ring-4 ring-primary/15" : "bg-muted-foreground/30"
                          )}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-medium leading-snug">{entry.note}</p>
                          <p className="mt-0.5 text-[11px] text-muted-foreground">
                            {formatDate(entry.at, dateLocale)}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </div>
          </section>

          {sellerNote && (
            <section className="overflow-hidden rounded-2xl border border-primary bg-primary/60 shadow-sm">
              <div className="flex items-center gap-2.5 border-b border-primary/70 px-5 py-3.5">
                <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-primary text-warning-hover">
                  <StickyNote className="size-4" />
                </span>
                <h2 className="text-sm font-semibold text-warning-hover">{t("orderNote")}</h2>
              </div>
              <div className="p-5">
                <p className="text-sm leading-relaxed text-warning-hover">{sellerNote}</p>
                <p className="mt-3 text-[11px] text-warning-hover/80">
                  {t("orderTime", { date: formatDate(order.createdAt, dateLocale) })}
                </p>
              </div>
            </section>
          )}

          <section className="overflow-hidden rounded-2xl border bg-card shadow-sm">
            <CardHeader icon={Zap} title={t("actions")} />
            <div className="p-5">
              {nextStatuses.length > 0 ? (
                <div className="flex flex-wrap items-center gap-2">
                  {nextStatuses.map((status) =>
                    status === "CANCELLED" ? (
                      <div key={status} className="[&>button]:h-9 [&>button]:rounded-lg">
                        <CancelOrderButton orderId={order.id} />
                      </div>
                    ) : (
                      <form
                        key={status}
                        action={updateOrderStatusAction.bind(null, order.id, status)}
                      >
                        <Button type="submit" size="sm" className="h-9 rounded-lg px-5 font-semibold">
                          <CheckCircle2 className="size-4" />
                          {tAction.has(status) ? tAction(status) : status}
                        </Button>
                      </form>
                    )
                  )}
                </div>
              ) : (
                <div className="flex items-center gap-3 rounded-xl border border-dashed bg-muted/30 px-4 py-3.5">
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground">
                    <Info className="size-4" />
                  </span>
                  <p className="text-sm text-muted-foreground">{t("noActions")}</p>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>

    </div>
  );
}
