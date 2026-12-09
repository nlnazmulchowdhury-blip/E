import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

// ডেলিভারি ট্র্যাকিং-এর একমাত্র ডেটা-সোর্স। অগ্রাধিকার:
// ১) DELIVERY_API_URL সেট থাকলে কুরিয়ার/ডেলিভারি সার্ভিসের API থেকে লাইভ ডেটা।
// ২) না থাকলে লগইন করা গ্রাহকের চলমান অর্ডার (PACKED/SHIPPED) থেকে স্টেটাস।
// ৩) কিছু না থাকলে ডিজাইন প্রিভিউ — যাতে হোমপেজ কখনো খালি না দেখায়।
//
// API চুক্তি (পরে ডেলিভারি সার্ভিস যোগ করলে এই একটাই ফরম্যাট মানলেই হবে):
//   GET {DELIVERY_API_URL}/track?order=<orderNumber>
//   Authorization: Bearer <DELIVERY_API_KEY>
//   → {
//       orderNumber, stage: "PACKED" | "PICKED_UP" | "IN_TRANSIT" | "DELIVERED",
//       courierName, courierRating, etaMinutes, distanceKm,
//       from, to, amount, customer
//     }

export const TRACKING_STEPS = ["প্যাকড", "পিকআপ", "পথে", "ডেলিভারড"] as const;

export type TrackingStage = 0 | 1 | 2 | 3;

export type DeliveryTracking = {
  orderNumber: string;
  orderId: string | null;
  stage: TrackingStage;
  etaMinutes: number | null;
  distanceKm: number | null;
  courierName: string | null;
  courierRating: number | null;
  fromLabel: string;
  toLabel: string;
  amount: number;
  customerName: string;
  /** true = আসল অর্ডার/API ডেটা, false = ডিজাইন প্রিভিউ */
  live: boolean;
};

const PROVIDER_STAGES: Record<string, TrackingStage> = {
  PENDING: 0,
  PACKED: 0,
  PICKED_UP: 1,
  PICKUP: 1,
  IN_TRANSIT: 2,
  ON_THE_WAY: 2,
  OUT_FOR_DELIVERY: 2,
  DELIVERED: 3,
};

function toNumber(value: unknown): number | null {
  const num =
    typeof value === "number" ? value : typeof value === "string" ? Number(value) : Number.NaN;
  return Number.isFinite(num) ? num : null;
}

function stageFrom(value: string): TrackingStage {
  return PROVIDER_STAGES[value.trim().toUpperCase()] ?? 0;
}

function cityFromAddress(address: string | null | undefined): string {
  if (!address) return "ঢাকা, বাংলাদেশ";
  const parts = address
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  return parts.slice(-2).join(", ").slice(0, 40) || "ঢাকা, বাংলাদেশ";
}

async function fetchFromProvider(order: {
  id: string;
  orderNumber: string;
}): Promise<DeliveryTracking | null> {
  const base = process.env.DELIVERY_API_URL?.trim();
  if (!base) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);
  try {
    const res = await fetch(
      `${base.replace(/\/+$/, "")}/track?order=${encodeURIComponent(order.orderNumber)}`,
      {
        headers: {
          Accept: "application/json",
          ...(process.env.DELIVERY_API_KEY
            ? { Authorization: `Bearer ${process.env.DELIVERY_API_KEY}` }
            : {}),
        },
        signal: controller.signal,
        cache: "no-store",
      }
    );
    if (!res.ok) return null;

    const data = (await res.json()) as Record<string, unknown>;
    return {
      orderNumber: typeof data.orderNumber === "string" ? data.orderNumber : order.orderNumber,
      orderId: order.id,
      stage: stageFrom(typeof data.stage === "string" ? data.stage : ""),
      etaMinutes: toNumber(data.etaMinutes),
      distanceKm: toNumber(data.distanceKm),
      courierName: typeof data.courierName === "string" ? data.courierName : null,
      courierRating: toNumber(data.courierRating),
      fromLabel: typeof data.from === "string" ? data.from : "TemoBay হাব, তেজগাঁও",
      toLabel: typeof data.to === "string" ? data.to : "গ্রাহকের ঠিকানা",
      amount: toNumber(data.amount) ?? 0,
      customerName: typeof data.customer === "string" ? data.customer : "গ্রাহক",
      live: true,
    };
  } catch {
    // API ডাউন/টাইমআউট হলে নিচের ফলব্যাক চলবে — পেজ ভাঙবে না।
    return null;
  } finally {
    clearTimeout(timer);
  }
}

const DEMO_TRACKING: DeliveryTracking = {
  orderNumber: "TB-1024",
  orderId: null,
  stage: 1,
  etaMinutes: 7,
  distanceKm: 4.2,
  courierName: "রাকিব হাসান",
  courierRating: 4.8,
  fromLabel: "TemoBay হাব, তেজগাঁও",
  toLabel: "ধানমন্ডি, ঢাকা",
  amount: 1640,
  customerName: "নমুনা গ্রাহক",
  live: false,
};

export async function getDeliveryTracking(): Promise<DeliveryTracking> {
  const session = await auth();
  const userId = session?.user?.id;

  let order = null;
  if (userId) {
    order = await prisma.order.findFirst({
      where: {
        userId,
        parentId: null,
        status: { in: ["PACKED", "SHIPPED"] },
      },
      orderBy: { updatedAt: "desc" },
      include: { shipment: true },
    });
  }

  if (order) {
    const fromProvider = await fetchFromProvider(order);
    if (fromProvider) return fromProvider;

    const shipmentStatus = order.shipment?.status ?? "";
    return {
      orderNumber: order.orderNumber,
      orderId: order.id,
      stage:
        shipmentStatus === "DELIVERED"
          ? 3
          : shipmentStatus === "IN_TRANSIT"
            ? 2
            : shipmentStatus === "PICKED_UP" || order.status === "PACKED"
              ? 1
              : order.status === "SHIPPED"
                ? 2
                : 0,
      etaMinutes: null,
      distanceKm: null,
      courierName: order.shipment?.partner
        ? order.shipment.partner.charAt(0) + order.shipment.partner.slice(1).toLowerCase()
        : null,
      courierRating: null,
      fromLabel: "TemoBay হাব, তেজগাঁও",
      toLabel: cityFromAddress(order.shippingAddress),
      amount: Number(order.total ?? order.subtotal ?? 0),
      customerName: order.shippingName || session?.user?.name || "গ্রাহক",
      live: true,
    };
  }

  return DEMO_TRACKING;
}
