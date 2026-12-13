import { prisma } from "@/lib/prisma";
import { getDeliveryCouriers } from "@/lib/delivery-couriers";
import { redxTrackParcel, redxParcelInfo } from "@/lib/redx";
import { appendShippingHistory } from "@/lib/seller-shipping";
import {
  SHIPMENT_STATUS_RANK,
  isTerminalShipmentStatus,
  shipmentStatusFromCourierText,
  redxStatusToShipmentStatus,
  type ShipmentStatus,
} from "@/lib/shipping";
import { ORDER_FLOW, type OrderStatus } from "@/lib/order-status";
import { changeOrderStatus } from "@/lib/order-status-change";

// কুরিয়ার স্ট্যাটাস → অর্ডার স্ট্যাটাস। PENDING = শিপমেন্ট তৈরি হয়েছে,
// কিন্তু কুরিয়ার এখনো প্যাকেজ নেয়নি, তাই অর্ডার PACKED-এ থাকে।
export async function applyShipmentStatusToOrder(
  orderId: string,
  status: ShipmentStatus
): Promise<void> {
  if (status === "DELIVERED") {
    await moveOrderForward(orderId, "SHIPPED", "কুরিয়ার ডেলিভারির জন্য প্যাকেজ নিয়েছে");
    await changeOrderStatus({
      orderId,
      status: "DELIVERED",
      actor: { role: "SYSTEM", note: "কুরিয়ার ডেলিভারি কনফার্ম করেছে", forced: true },
    });
    return;
  }

  if (status === "RETURNED") {
    await changeOrderStatus({
      orderId,
      status: "RETURNED",
      actor: { role: "SYSTEM", note: "কুরিয়ার প্যাকেজ ফেরত দিয়েছে", forced: true },
    });
    return;
  }

  if (
    status === "PICKED_UP" ||
    status === "IN_TRANSIT" ||
    status === "OUT_FOR_DELIVERY" ||
    status === "DELIVERY_FAILED"
  ) {
    await moveOrderForward(orderId, "SHIPPED", "কুরিয়ার প্যাকেজ গ্রহণ করেছে");
  }
}

// অর্ডারকে ধাপে ধাপে সামনে এগোয় (history-তে প্রতিটি ধাপ থাকে)
async function moveOrderForward(orderId: string, target: OrderStatus, note: string) {
  const targetIndex = ORDER_FLOW.indexOf(target as (typeof ORDER_FLOW)[number]);
  if (targetIndex < 0) return;

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: { status: true },
  });
  if (!order) return;

  const currentIndex = ORDER_FLOW.indexOf(order.status as (typeof ORDER_FLOW)[number]);
  if (currentIndex < 0 || currentIndex >= targetIndex) return;

  for (let index = currentIndex + 1; index <= targetIndex; index++) {
    await changeOrderStatus({
      orderId,
      status: ORDER_FLOW[index],
      actor: { role: "SYSTEM", note, forced: true },
    });
  }
}

// পিকআপ রিকোয়েস্ট পাঠালে অর্ডার PACKED পর্যন্ত এগোয়
export async function ensureOrderPacked(orderId: string) {
  await moveOrderForward(orderId, "PACKED", "কুরিয়ারে পিকআপ রিকোয়েস্ট পাঠানো হয়েছে");
}

export type TrackingSyncResult = {
  ok: boolean;
  status?: ShipmentStatus;
  applied?: boolean;
  events?: number;
  error?: string;
};

/**
 * কুরিয়ার ট্র্যাকিং API থেকে সর্বশেষ অবস্থা এনে শিপমেন্ট ও অর্ডার আপডেট করে।
 * সেলার অ্যাকশন, ওয়েবহুক আর Cron — সবাই এটি ডাকে।
 */
export async function syncShipmentTracking(
  orderId: string,
  options?: { force?: boolean }
): Promise<TrackingSyncResult> {
  const shipment = await prisma.shipment.findUnique({ where: { orderId } });
  if (!shipment) return { ok: false, error: "শিপমেন্ট পাওয়া যায়নি" };

  const currentStatus = shipment.status as ShipmentStatus;
  const couriers = await getDeliveryCouriers();
  const courier = couriers.find((item) => item.id === shipment.partner);
  const trackingId = shipment.trackingCode?.trim() ?? "";

  if (!courier?.apiKey || !trackingId) {
    return { ok: false, error: "এই কুরিয়ার API কী বা ট্র্যাকিং নম্বর নেই" };
  }
  if (isTerminalShipmentStatus(currentStatus) && !options?.force) {
    return { ok: true, status: currentStatus, applied: false, events: 0 };
  }

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: { orderNumber: true, sellerId: true },
  });
  const historyTarget = order?.sellerId
    ? { sellerId: order.sellerId, orderId }
    : null;

  let events;
  let infoStatus: string | null = null;
  try {
    events = await redxTrackParcel(courier.apiBaseUrl, courier.apiKey, trackingId);
    // /parcel/info থেকে status field নিই (production-এ এটি বিশ্বাসযোগ্য);
    // sandbox-এ unreachable হলে null থাকে, তখন track messages-এ ভরসা করি
    try {
      const info = await redxParcelInfo(courier.apiBaseUrl, courier.apiKey, trackingId);
      infoStatus = info.status;
    } catch {
      infoStatus = null;
    }
  } catch (error) {
    const raw = error instanceof Error ? error.message : "ট্র্যাকিং আনা যায়নি";
    // RedX স্যান্ডবক্সে ফেক/পুরোনো ট্র্যাকিং নম্বরে 404 "No parcel data found!" আসে —
    // ব্যবহারকারীকে স্পষ্টভাবে বলি যে এই নম্বর RedX-এ নেই।
    const message = /404|No parcel data/i.test(raw)
      ? "এই ট্র্যাকিং নম্বর RedX-এ পাওয়া যায়নি (হয়তো পুরোনো বা ফেক নম্বর)। নতুন RedX শিপমেন্ট তৈরি করে আবার চেষ্টা করুন।"
      : raw;
    if (historyTarget) {
      await appendShippingHistory(historyTarget.sellerId, orderId, {
        status: currentStatus,
        note: `কুরিয়ার আপডেট ব্যর্থ: ${message}`,
        at: new Date().toISOString(),
      });
    }
    return { ok: false, error: message };
  }

  const now = new Date().toISOString();
  let nextStatus: ShipmentStatus | null = null;
  const seen = new Set<string>();

  // /parcel/info থেকে পাওয়া status (production) — সর্বোচ্চ rank হিসেবে ধরি
  const infoMapped = redxStatusToShipmentStatus(infoStatus);
  if (infoMapped) {
    nextStatus = infoMapped;
  }

  for (const event of events) {
    const message = (event.message_bn || event.message_en || "").trim();
    if (!message) continue;
    const mapped = shipmentStatusFromCourierText(`${message} ${event.message_en ?? ""}`);
    if (mapped && (!nextStatus || SHIPMENT_STATUS_RANK[mapped] > SHIPMENT_STATUS_RANK[nextStatus])) {
      nextStatus = mapped;
    }
    const at =
      event.time && !Number.isNaN(Date.parse(event.time))
        ? new Date(event.time).toISOString()
        : now;
    const key = `${at}|${message}`;
    if (seen.has(key)) continue; // একই ইভেন্ট একবারই
    seen.add(key);

    if (historyTarget) {
      const existing = await appendShippingHistory(historyTarget.sellerId, orderId, {
        status: mapped ?? currentStatus,
        note: message,
        at,
      });
      void existing;
    }
  }

  // পেছনে ফেরা বা একই স্ট্যাটাস আবার লেখা বন্ধ
  const applies =
    nextStatus !== null &&
    nextStatus !== currentStatus &&
    SHIPMENT_STATUS_RANK[nextStatus] > SHIPMENT_STATUS_RANK[currentStatus];

  if (applies && nextStatus) {
    await prisma.shipment.update({
      where: { orderId },
      data: {
        status: nextStatus,
        deliveredAt: nextStatus === "DELIVERED" ? new Date() : shipment.deliveredAt,
        shippedAt:
          nextStatus === "PICKED_UP" ||
          nextStatus === "IN_TRANSIT" ||
          nextStatus === "OUT_FOR_DELIVERY" ||
          nextStatus === "DELIVERED"
            ? (shipment.shippedAt ?? new Date())
            : shipment.shippedAt,
      },
    });
    await applyShipmentStatusToOrder(orderId, nextStatus);

    if (historyTarget) {
      await appendShippingHistory(historyTarget.sellerId, orderId, {
        status: nextStatus,
        note: "কুরিয়ার থেকে স্ট্যাটাস আপডেট হয়েছে",
        at: now,
      });
    }
  }

  return {
    ok: true,
    status: applies && nextStatus ? nextStatus : currentStatus,
    applied: applies,
    events: events.length,
  };
}

// Cron: যে শিপমেন্টগুলো এখনো শেষ হয়নি সেগুলোর ট্র্যাকিং আপডেট করে
export async function syncActiveShipments(limit = 50) {
  const shipments = await prisma.shipment.findMany({
    where: {
      status: { in: ["PENDING", "PICKED_UP", "IN_TRANSIT", "OUT_FOR_DELIVERY", "DELIVERY_FAILED"] },
      trackingCode: { not: null },
    },
    orderBy: { updatedAt: "asc" },
    take: limit,
    select: { orderId: true },
  });

  let updated = 0;
  const errors: { orderId: string; error: string }[] = [];

  for (const shipment of shipments) {
    try {
      const result = await syncShipmentTracking(shipment.orderId);
      if (result.applied) updated += 1;
      if (!result.ok && result.error) errors.push({ orderId: shipment.orderId, error: result.error });
    } catch (error) {
      errors.push({
        orderId: shipment.orderId,
        error: error instanceof Error ? error.message : "সিঙ্ক ব্যর্থ",
      });
    }
  }

  return { checked: shipments.length, updated, errors };
}
