import Link from "next/link";
import { Fragment } from "react";
import { ArrowUpRight } from "lucide-react";
import { formatBDT, formatDate } from "@/lib/format";
import {
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  type OrderStatus,
} from "@/lib/order-status";
import { RouteMap } from "@/components/shared/route-map";

type Money = number | string | { toNumber(): number } | null;

type OrderForCard = {
  id: string;
  orderNumber: string;
  status: string;
  createdAt: Date;
  total: Money;
  shippingAddress: string | null;
  paymentMethod: string | null;
  subOrders: {
    shipment: { status: string; partner: string | null } | null;
    seller: { shop: { name: string } | null } | null;
    items: {
      id: string;
      product: { title: string; images: { url: string }[] };
    }[];
  }[];
};

const STAGES = ["কনফার্মড", "প্যাকড", "পথে", "ডেলিভারড"];

const STAGE_BY_STATUS: Record<string, number> = {
  PENDING: 0,
  CONFIRMED: 0,
  PROCESSING: 1,
  PACKED: 1,
  SHIPPED: 2,
  DELIVERED: 3,
};

function stageOf(status: string) {
  return STAGE_BY_STATUS[status] ?? 0;
}

function isClosed(status: string) {
  return status === "CANCELLED" || status === "RETURNED" || status === "REFUNDED";
}

function badgeTone(status: string) {
  if (status === "DELIVERED") return "bg-emerald-100 text-emerald-700";
  if (isClosed(status)) return "bg-rose-100 text-rose-600";
  if (status === "SHIPPED") return "bg-amber-100 text-amber-700";
  return "bg-navy text-white";
}

// ছোট লেবেলের জন্য ঠিকানার শেষ অংশগুলো (শহর/এলাকা)
function cityOf(address: string | null) {
  if (!address) return "ঠিকানা দেওয়া হয়নি";
  const parts = address
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  return parts.slice(-2).join(", ").slice(0, 34) || "ঠিকানা দেওয়া হয়নি";
}

export function OrderTrackingCard({ order }: { order: OrderForCard }) {
  const items = order.subOrders.flatMap((sub) => sub.items);
  const shops = order.subOrders
    .map((sub) => sub.seller?.shop?.name)
    .filter((name): name is string => Boolean(name));
  const shipments = order.subOrders
    .map((sub) => sub.shipment)
    .filter((shipment): shipment is { status: string; partner: string | null } => Boolean(shipment));

  const closed = isClosed(order.status);
  const stage = stageOf(order.status);
  const courierName =
    shipments.find((shipment) => shipment.partner)?.partner?.replace(
      /^./,
      (c) => c.toUpperCase()
    ) ?? null;
  const statusLabel = ORDER_STATUS_LABELS[order.status as OrderStatus] ?? order.status;
  const detailHref = `/account/orders/${order.id}`;

  return (
    <article className="overflow-hidden rounded-[28px] border bg-card shadow-sm transition-shadow hover:shadow-lg">
      <div className="relative h-36 overflow-hidden bg-[#edf0e4]">
        <RouteMap stage={stage} muted={closed} />
        <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-[10px] font-semibold text-navy shadow-sm backdrop-blur">
          {statusLabel}
        </span>
        <Link
          href={detailHref}
          aria-label={`${order.orderNumber} অর্ডারের বিস্তারিত`}
          className="absolute right-3 top-3 grid size-8 place-items-center rounded-full bg-white text-navy shadow-sm transition-transform hover:scale-105"
        >
          <ArrowUpRight className="size-4" />
        </Link>
      </div>

      <div className="relative -mt-6 rounded-t-[24px] border-t bg-card px-4 pb-4 pt-4">
        <div className="flex items-center gap-3">
          {items.length > 0 ? (
            <div className="flex shrink-0 -space-x-2">
              {items.slice(0, 3).map((item) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={item.id}
                  src={item.product.images[0]?.url ?? "/placeholder.svg"}
                  alt=""
                  className="size-10 rounded-full border-2 border-card object-cover"
                />
              ))}
            </div>
          ) : (
            <div className="grid size-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-amber-400 to-orange-500 text-xs font-bold text-white">
              TB
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-[10px] text-muted-foreground">
              {courierName ? "কুরিয়ার" : "সেলার"}
            </p>
            <p className="truncate text-sm font-semibold">
              {courierName ?? shops[0] ?? "TemoBay"}
              {shops.length > 1 && (
                <span className="ml-1 text-[11px] font-normal text-muted-foreground">
                  +{shops.length - 1}
                </span>
              )}
            </p>
          </div>
          <Link
            href={detailHref}
            className="shrink-0 rounded-full bg-navy px-3 py-1.5 text-[11px] font-semibold text-white transition-opacity hover:opacity-90"
          >
            বিস্তারিত
          </Link>
        </div>

        <div className="mt-3 flex items-center justify-between gap-2 rounded-full bg-muted px-3 py-2 text-[11px]">
          <span className="flex items-center gap-1.5 truncate font-medium">
            <span
              className={
                closed
                  ? "size-1.5 shrink-0 rounded-full bg-rose-500"
                  : "size-1.5 shrink-0 rounded-full bg-emerald-500"
              }
            />
            {closed ? statusLabel : `${STAGES[stage]} · ${items.length}টি প্রোডাক্ট`}
          </span>
          <span className="shrink-0 text-muted-foreground">
            {items.length > 0 ? `${shops.length || 1} সেলার` : formatDate(order.createdAt)}
          </span>
        </div>

        <div className="mt-3 flex items-center justify-between gap-2">
          <div>
            <p className="text-[10px] text-muted-foreground">অর্ডার</p>
            <p className="text-base font-bold tracking-tight">{order.orderNumber}</p>
          </div>
          <span
            className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${badgeTone(order.status)}`}
          >
            {statusLabel}
          </span>
        </div>

        <div className="mt-3">
          <p className="text-center text-[10px] font-medium text-muted-foreground">
            {closed ? "প্রক্রিয়া বন্ধ" : `${STAGES[stage]} পর্যন্ত`}
          </p>
          <div className="mt-2 flex items-center">
            {STAGES.map((label, index) => (
              <Fragment key={label}>
                <span
                  className={
                    !closed && index <= stage
                      ? "size-2.5 shrink-0 rounded-full bg-[#f5a623] ring-2 ring-amber-200"
                      : "size-2.5 shrink-0 rounded-full border border-dashed border-muted-foreground/50 bg-card"
                  }
                />
                {index < STAGES.length - 1 && (
                  <span
                    className={
                      !closed && index < stage
                        ? "h-0.5 flex-1 bg-[#f5a623]"
                        : "flex-1 border-t border-dashed border-muted-foreground/40"
                    }
                  />
                )}
              </Fragment>
            ))}
          </div>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-3">
          <div className="min-w-0">
            <p className="text-[10px] text-muted-foreground">থেকে</p>
            <p className="truncate text-xs font-medium">{shops[0] ?? "TemoBay"}</p>
          </div>
          <div className="min-w-0">
            <p className="text-[10px] text-muted-foreground">গন্তব্য</p>
            <p className="truncate text-xs font-medium">{cityOf(order.shippingAddress)}</p>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-3 border-t pt-3">
          <div className="min-w-0">
            <p className="text-[10px] text-muted-foreground">অর্ডার মূল্য</p>
            <p className="text-xs font-semibold">{formatBDT(order.total ?? 0)}</p>
          </div>
          <div className="min-w-0">
            <p className="text-[10px] text-muted-foreground">পেমেন্ট</p>
            <p className="truncate text-xs font-semibold">
              {order.paymentMethod
                ? (PAYMENT_METHOD_LABELS[order.paymentMethod] ?? order.paymentMethod)
                : "—"}
            </p>
          </div>
        </div>
      </div>
    </article>
  );
}
