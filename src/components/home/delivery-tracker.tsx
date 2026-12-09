import { Fragment } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BellRing,
  MapPinned,
  MessageSquare,
  Navigation,
  Phone,
  ShieldCheck,
  Star,
} from "lucide-react";
import { formatBDT } from "@/lib/format";
import { RouteMap } from "@/components/shared/route-map";
import { TRACKING_STEPS, type DeliveryTracking } from "@/lib/delivery-tracking";
import { Button } from "@/components/ui/button";

export function DeliveryTracker({ tracking }: { tracking: DeliveryTracking }) {
  const { stage } = tracking;
  const trackHref = tracking.orderId
    ? `/account/orders/${tracking.orderId}`
    : "/account/orders";
  const etaText = tracking.etaMinutes != null ? `${tracking.etaMinutes} মিনিট` : "শীঘ্রই";
  const initials = (tracking.courierName ?? "T B")
    .split(" ")
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join("");

  return (
    <div className="w-full max-w-sm overflow-hidden rounded-[28px] border bg-card shadow-xl shadow-black/10">
      <div className="relative h-44 overflow-hidden bg-[#edf0e4]">
        <RouteMap stage={stage} />
        <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-[10px] font-semibold text-navy shadow-sm backdrop-blur">
          {tracking.live ? "লাইভ ট্র্যাকিং" : "ডিজাইন প্রিভিউ"}
        </span>
        <Link
          href={trackHref}
          aria-label="পুরো ট্র্যাকিং দেখুন"
          className="absolute right-3 top-3 grid size-8 place-items-center rounded-full bg-white text-navy shadow-sm transition-transform hover:scale-105"
        >
          <Navigation className="size-4" />
        </Link>
      </div>

      <div className="relative -mt-6 rounded-t-[24px] border-t bg-card px-4 pb-5 pt-4">
        <div className="flex items-center gap-3">
          <div className="grid size-11 shrink-0 place-items-center rounded-full bg-gradient-to-br from-amber-400 to-orange-500 text-sm font-bold text-white">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
              ডেলিভারি
              <Star className="size-3 fill-amber-400 text-amber-400" />
              <span className="font-semibold text-foreground">
                {tracking.courierRating ?? "—"}
              </span>
            </p>
            <p className="truncate text-sm font-semibold">
              {tracking.courierName ?? "কুরিয়ার নির্ধারণ হচ্ছে"}
            </p>
          </div>
          <div className="flex shrink-0 gap-2">
            <Link
              href={trackHref}
              aria-label="কুরিয়ার ট্র্যাক করুন"
              className="grid size-9 place-items-center rounded-full bg-navy text-white transition-opacity hover:opacity-90"
            >
              <Phone className="size-4" />
            </Link>
            <Link
              href="/account/orders"
              aria-label="অর্ডারের বার্তা দেখুন"
              className="grid size-9 place-items-center rounded-full bg-navy text-white transition-opacity hover:opacity-90"
            >
              <MessageSquare className="size-4" />
            </Link>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between gap-2 rounded-full bg-muted px-3 py-2 text-[11px]">
          <span className="flex items-center gap-1.5 font-medium">
            <span className="size-1.5 rounded-full bg-emerald-500" />
            {TRACKING_STEPS[stage]} · {etaText}-এ পৌঁছাবে
          </span>
          {tracking.distanceKm != null && (
            <span className="shrink-0 text-muted-foreground">
              {tracking.distanceKm} কিমি বাকি
            </span>
          )}
        </div>

        <div className="mt-4 flex items-center justify-between gap-2">
          <div>
            <p className="text-[10px] text-muted-foreground">বুকিং</p>
            <p className="text-lg font-bold tracking-tight">{tracking.orderNumber}</p>
          </div>
          <span className="rounded-full bg-navy px-3 py-1 text-[10px] font-semibold text-white">
            {tracking.live ? "চলমান" : "নমুনা"}
          </span>
        </div>

        <div className="mt-3">
          <p className="text-center text-[10px] font-medium text-muted-foreground">
            {etaText} বাকি
          </p>
          <div className="mt-2 flex items-center">
            {TRACKING_STEPS.map((label, index) => (
              <Fragment key={label}>
                <span
                  className={
                    index <= stage
                      ? "size-3 shrink-0 rounded-full bg-[#f5a623] ring-2 ring-amber-200"
                      : "size-3 shrink-0 rounded-full border border-dashed border-muted-foreground/50 bg-card"
                  }
                />
                {index < TRACKING_STEPS.length - 1 && (
                  <span
                    className={
                      index < stage
                        ? "h-0.5 flex-1 bg-[#f5a623]"
                        : "flex-1 border-t border-dashed border-muted-foreground/40"
                    }
                  />
                )}
              </Fragment>
            ))}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <div className="min-w-0">
            <p className="text-[10px] text-muted-foreground">থেকে</p>
            <p className="truncate text-xs font-medium">{tracking.fromLabel}</p>
          </div>
          <div className="min-w-0">
            <p className="text-[10px] text-muted-foreground">গন্তব্য</p>
            <p className="truncate text-xs font-medium">{tracking.toLabel}</p>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-3 border-t pt-3">
          <div className="min-w-0">
            <p className="text-[10px] text-muted-foreground">অর্ডার মূল্য</p>
            <p className="text-xs font-semibold">{formatBDT(tracking.amount)}</p>
          </div>
          <div className="min-w-0">
            <p className="text-[10px] text-muted-foreground">কাস্টমার</p>
            <p className="truncate text-xs font-semibold">{tracking.customerName}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

const HIGHLIGHTS = [
  { icon: MapPinned, text: "ম্যাপে লাইভ লোকেশন ও রুট" },
  { icon: BellRing, text: "প্রতি ধাপে অটো আপডেট" },
  { icon: ShieldCheck, text: "কুরিয়ার ও অর্ডারের তথ্য একসাথে" },
];

export function DeliveryTrackingSection({ tracking }: { tracking: DeliveryTracking }) {
  return (
    <section className="border-b bg-muted/40">
      <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-12 md:grid-cols-2 md:py-16">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-navy px-3 py-1 text-[11px] font-semibold text-white">
            <Navigation className="size-3.5" />
            লাইভ ডেলিভারি
          </span>
          <h2 className="mt-4 text-2xl font-bold leading-tight md:text-3xl">
            আপনার পার্সেল এখন কোথায়?
          </h2>
          <p className="mt-3 max-w-md text-sm text-muted-foreground">
            প্যাকিং থেকে দরজায় পৌঁছানো পর্যন্ত প্রতিটি ধাপ এক জায়গায় দেখুন — কুরিয়ার,
            আনুমানিক সময় আর বাকি দূরত্বসহ।
          </p>
          <ul className="mt-5 space-y-2.5">
            {HIGHLIGHTS.map((item) => (
              <li key={item.text} className="flex items-center gap-2.5 text-sm">
                <span className="grid size-7 place-items-center rounded-full bg-brand/15 text-[#b07800]">
                  <item.icon className="size-4" />
                </span>
                {item.text}
              </li>
            ))}
          </ul>
          <Button asChild className="mt-6">
            <Link href="/account/orders">
              আমার অর্ডার ট্র্যাক করুন
              <ArrowRight className="size-4" />
            </Link>
          </Button>
        </div>

        <div className="flex justify-center md:justify-end">
          <DeliveryTracker tracking={tracking} />
        </div>
      </div>
    </section>
  );
}
