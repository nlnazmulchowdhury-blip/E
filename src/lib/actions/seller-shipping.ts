"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { resolveSellerProfile } from "@/lib/seller-context";
import {
  generateTrackingCode,
  shipmentStatusFromCourierText,
  SHIPMENT_STATUSES,
  type ShipmentStatus,
} from "@/lib/shipping";
import { getSellerShippingMeta, appendShippingHistory, sellerShippingKey } from "@/lib/seller-shipping";
import { getDeliveryCouriers } from "@/lib/delivery-couriers";
import { updateOrderStatus } from "@/lib/actions/orders";
import {
  applyShipmentStatusToOrder,
  ensureOrderPacked,
  syncShipmentTracking,
} from "@/lib/courier-sync";
import {
  redxCharge,
  redxCreateParcel,
  redxDeliveryAreas,
  redxPickupStores,
  redxTrackParcel,
} from "@/lib/redx";
import type { DeliveryCourier, SellerShippingMeta } from "@/lib/shipping";

export type ShippingState = {
  errors?: Record<string, string[]>;
  message?: string;
};

async function requireSeller() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const profile = await resolveSellerProfile(session);

  if (!profile || profile.status !== "APPROVED" || profile.deletedAt || !profile.shop) {
    redirect("/access-denied");
  }

  return profile;
}

async function saveMeta(sellerId: string, meta: SellerShippingMeta) {
  const key = sellerShippingKey(sellerId);
  await prisma.siteSetting.upsert({
    where: { key },
    create: { key, value: meta as unknown as Prisma.InputJsonValue },
    update: { value: meta as unknown as Prisma.InputJsonValue },
  });
}

function isShipmentStatus(value: string): value is ShipmentStatus {
  return (SHIPMENT_STATUSES as readonly string[]).includes(value);
}

// অ্যাডমিন /admin/shipping-এ যে কুরিয়ারগুলো চালু করেছে, সেলার শুধু সেগুলোই বেছে নিতে পারে
async function findCourier(partner: string) {
  const couriers = await getDeliveryCouriers();
  return couriers.find((courier) => courier.id === partner && courier.active) ?? null;
}

function normalizeBdPhone(value: string | null | undefined) {
  const digits = (value ?? "").replace(/[^0-9]/g, "");
  if (digits.startsWith("880")) return `0${digits.slice(3)}`;
  if (digits.length === 10 && digits.startsWith("1")) return `0${digits}`;
  return digits;
}

// পিকআপ স্টোর ও কাস্টমারের এলাকা — চার্জ হিসাব ও পার্সেল তৈরিতে একই তথ্য লাগে
async function resolveRedxStoreAndArea(courier: DeliveryCourier, address: string) {
  const stores = await redxPickupStores(courier.apiBaseUrl, courier.apiKey);
  const store =
    (courier.storeId && stores.find((s) => String(s.id) === courier.storeId)) || stores[0];
  if (!store) return { error: "RedX পিকআপ স্টোর পাওয়া যায়নি" as const };

  const parts = address.split(",").map((p) => p.trim());
  const district = parts.length >= 3 ? parts[parts.length - 2] : parts[parts.length - 1];

  let areas: Awaited<ReturnType<typeof redxDeliveryAreas>> = [];
  try {
    areas = await redxDeliveryAreas(courier.apiBaseUrl, courier.apiKey, district);
  } catch {
    areas = [];
  }
  if (areas.length === 0) {
    try {
      areas = await redxDeliveryAreas(courier.apiBaseUrl, courier.apiKey);
    } catch {
      areas = [];
    }
  }
  const area = areas[0];
  if (!area) return { error: "RedX ডেলিভারি এরিয়া পাওয়া যায়নি" as const };
  return { store, area };
}

type PickupOrder = {
  orderNumber: string;
  subtotal: Prisma.Decimal;
  items: { product: { title: string | null } | null }[];
  parent: {
    shippingName: string | null;
    shippingPhone: string | null;
    shippingAddress: string | null;
    paymentMethod: string | null;
    total: Prisma.Decimal | null;
  } | null;
};

// কুরিয়ার API-তে পার্সেল তৈরি = ডেলিভারিম্যানকে পিকআপের রিকোয়েস্ট
async function createRedxPickup(
  courier: DeliveryCourier,
  order: PickupOrder,
  weightKg: number
): Promise<{ trackingId?: string; parcelId?: string | null; error?: string }> {
  const target = await resolveRedxStoreAndArea(
    courier,
    order.parent?.shippingAddress ?? ""
  );
  if ("error" in target) return { error: target.error };

  const isCod = order.parent?.paymentMethod === "COD";
  const codAmount = isCod ? Number(order.parent?.total ?? order.subtotal ?? 0) : 0;

  return redxCreateParcel(courier.apiBaseUrl, courier.apiKey, {
    customerName: order.parent?.shippingName ?? "কাস্টমার",
    customerPhone: normalizeBdPhone(order.parent?.shippingPhone),
    customerAddress: order.parent?.shippingAddress ?? "ঠিকানা দেওয়া নেই",
    deliveryAreaId: target.area.id,
    deliveryAreaName: target.area.name,
    merchantInvoiceId: order.orderNumber,
    cashCollectionAmount: codAmount,
    parcelWeight: weightKg > 0 ? weightKg : 1,
    value: Number(order.subtotal ?? 0),
    itemName: order.items[0]?.product?.title ?? undefined,
    pickupStoreId: target.store.id,
  });
}

export async function saveSellerShipment(
  _prevState: ShippingState,
  formData: FormData
): Promise<ShippingState> {
  const profile = await requireSeller();

  const orderId = String(formData.get("orderId") ?? "").trim();
  if (!orderId) return { errors: { orderId: ["শিপমেন্টের জন্য একটি অর্ডার নির্বাচন করুন"] } };

  const partner = String(formData.get("partner") ?? "").trim();
  const courier = await findCourier(partner);
  if (!courier) {
    return {
      errors: {
        partner: ["অ্যাডমিনের চালু করা ডেলিভারি তালিকা থেকে একটি কুরিয়ার নির্বাচন করুন"],
      },
    };
  }

  const trackingInput = String(formData.get("trackingCode") ?? "").trim();
  if (trackingInput && (trackingInput.length < 4 || trackingInput.length > 60)) {
    return { errors: { trackingCode: ["ট্র্যাকিং নম্বর ৪–৬০ অক্ষরের হতে হবে"] } };
  }
  // কুরিয়ার API থেকে নম্বর এলে সেটাই; না দিলে অটো-জেনারেটেড নম্বর
  let trackingCode = trackingInput || generateTrackingCode(partner);

  const costRaw = String(formData.get("cost") ?? "").trim();
  let cost = costRaw ? Number(costRaw) : 0;
  if (!Number.isFinite(cost) || cost < 0) {
    return { errors: { cost: ["সঠিক শিপিং খরচ দিন"] } };
  }
  const weightRaw = String(formData.get("weight") ?? "").trim();
  const weight = weightRaw ? Number(weightRaw) : 0;
  if (weightRaw && (!Number.isFinite(weight) || weight < 0)) {
    return { errors: { weight: ["সঠিক ওজন দিন (কেজিতে)"] } };
  }
  // চার্জ ০ হলে এবং RedX API থাকলে API থেকে চার্জ নিই (ভুল/বেশি চার্জ এড়াতে)
  if (cost === 0 && courier.apiKey) {
    const fetched = await fetchRedXCharge(orderId, weight);
    if (fetched.charge != null) cost = fetched.charge;
  }

  const order = await prisma.order.findFirst({
    where: { id: orderId, sellerId: profile.id, parentId: { not: null } },
    select: {
      id: true,
      orderNumber: true,
      subtotal: true,
      shipment: true,
      items: { select: { product: { select: { title: true } } } },
      parent: {
        select: {
          shippingName: true,
          shippingPhone: true,
          shippingAddress: true,
          paymentMethod: true,
          total: true,
        },
      },
    },
  });
  if (!order) {
    return { errors: { orderId: ["অর্ডারটি আপনার শপের নয় বা খুঁজে পাওয়া যায়নি"] } };
  }

  // পার্সেল আগেই তৈরি হলে নতুন পিকআপ রিকোয়েস্ট পাঠানো হবে না (ডাবল বুকিং এড়াতে)
  const alreadyBooked = Boolean(order.shipment?.parcelId);
  // কুরিয়ার API থাকলে পার্সেল তৈরি = ডেলিভারিম্যান পিকআপের রিকোয়েস্ট
  const canRequestPickup =
    !alreadyBooked && Boolean(courier.apiKey) && courier.id === "REDX";
  let parcelId = order.shipment?.parcelId ?? null;
  let pickupRequested = false;

  if (canRequestPickup) {
    let pickup: { trackingId?: string; parcelId?: string | null; error?: string };
    try {
      console.log("[redx] createRedxPickup start", { orderId, partner: courier.id, weight });
      pickup = await createRedxPickup(courier, order, weight);
      console.log("[redx] createRedxPickup result", pickup);
    } catch (e) {
      pickup = { error: e instanceof Error ? e.message : "কুরিয়ার পার্সেল তৈরি করেনি" };
      console.error("[redx] createRedxPickup threw", e);
    }
    if (pickup.error || !pickup.trackingId) {
      return {
        errors: {
          partner: [
            `পিকআপ রিকোয়েস্ট পাঠানো যায়নি: ${pickup.error ?? "কুরিয়ার ট্র্যাকিং নম্বর দেয়নি"}`,
          ],
        },
      };
    }
    trackingCode = pickup.trackingId;
    parcelId = pickup.parcelId ?? null;
    pickupRequested = true;
  }

  const now = new Date();
  const status: ShipmentStatus = alreadyBooked
    ? (order.shipment!.status as ShipmentStatus)
    : pickupRequested
      ? "PENDING"
      : "PICKED_UP";

  await prisma.shipment.upsert({
    where: { orderId },
    create: {
      orderId,
      partner,
      trackingCode,
      parcelId,
      status,
      shippedAt: pickupRequested ? null : now,
    },
    update: {
      partner,
      trackingCode,
      parcelId,
      status,
      shippedAt: pickupRequested ? order.shipment?.shippedAt ?? null : now,
      deliveredAt: null,
    },
  });

  if (!alreadyBooked) {
    if (pickupRequested) {
      // প্যাকিং শেষ, কুরিয়ার পিকআপের অপেক্ষায় — SHIPPED হবে কুরিয়ার নিশ্চিত করলে
      await ensureOrderPacked(orderId);
    } else {
      await applyShipmentStatusToOrder(orderId, "PICKED_UP");
    }
  }

  const meta = await getSellerShippingMeta(profile.id);
  const previous = meta.shipments[orderId];
  meta.shipments[orderId] = {
    cost,
    labelGeneratedAt: null,
    failedReason: null,
    history: [
      ...(previous?.history ?? []),
      {
        status,
        note: pickupRequested
          ? `${courier.name} • পিকআপ রিকোয়েস্ট পাঠানো হয়েছে • ${trackingCode}`
          : `${courier.name} • ${trackingCode}`,
        at: now.toISOString(),
      },
    ],
  };
  await saveMeta(profile.id, meta);

  revalidatePath("/seller/shipping");
  revalidatePath(`/seller/shipping/label/${orderId}`);
  revalidatePath(`/seller/shipping/track/${orderId}`);
  return {
    message: pickupRequested
      ? `${order.orderNumber} — ${courier.name}-এ পিকআপ রিকোয়েস্ট পাঠানো হয়েছে। ডেলিভারিম্যান প্যাকেজ নিতে আসবে। ট্র্যাকিং: ${trackingCode}`
      : `${order.orderNumber} — ${courier.name}-এ পাঠানো হয়েছে। ট্র্যাকিং: ${trackingCode}`,
  };
}

// আগে তৈরি শিপমেন্টের কুরিয়ার বদল — সেলার অন্য ডেলিভারি প্লাটফর্মে পাঠাতে পারবে
// সেলার "প্যাক করেছি" চাপলে অর্ডার PACKED হয়ে শিপিং পেজে চলে যায়
export async function packOrderForPickup(orderId: string) {
  const profile = await requireSeller();

  const order = await prisma.order.findFirst({
    where: { id: orderId, sellerId: profile.id, parentId: { not: null } },
    select: { id: true, status: true },
  });
  if (!order) return;

  await updateOrderStatus(orderId, "PACKED");

  revalidatePath("/seller/shipping");
  redirect(`/seller/shipping?orderId=${orderId}`);
}

export async function sendToSteadfast(orderId: string) {
  const profile = await requireSeller();

  const order = await prisma.order.findFirst({
    where: { id: orderId, sellerId: profile.id, parentId: { not: null } },
    select: { id: true, orderNumber: true, status: true },
  });
  if (!order) return;

  const trackingCode = generateTrackingCode("STEADFAST");
  const now = new Date();

  await prisma.shipment.upsert({
    where: { orderId },
    create: {
      orderId,
      partner: "STEADFAST",
      trackingCode,
      status: "PICKED_UP",
      shippedAt: now,
    },
    update: {
      partner: "STEADFAST",
      trackingCode,
      status: "PICKED_UP",
      shippedAt: now,
    },
  });

  await applyShipmentStatusToOrder(orderId, "PICKED_UP");

  const meta = await getSellerShippingMeta(profile.id);
  const previous = meta.shipments[orderId];
  meta.shipments[orderId] = {
    cost: previous?.cost ?? 0,
    labelGeneratedAt: previous?.labelGeneratedAt ?? null,
    failedReason: null,
    history: [
      ...(previous?.history ?? []),
      { status: "PICKED_UP", note: "Steadfast-এ পাঠানো হয়েছে", at: now.toISOString() },
    ],
  };
  await saveMeta(profile.id, meta);

  revalidatePath("/seller/orders");
  revalidatePath("/seller/shipping");
}

export async function assignShipmentCourier(orderId: string, formData: FormData) {
  const profile = await requireSeller();
  const partner = String(formData.get("partner") ?? "").trim();
  const courier = await findCourier(partner);
  if (!courier) return;

  const order = await prisma.order.findFirst({
    where: { id: orderId, sellerId: profile.id, parentId: { not: null } },
    select: { shipment: true },
  });
  if (!order?.shipment) return;
  // কুরিয়ারে পার্সেল বুক হয়ে গেলে কুরিয়ার বদলানো যায় না (ডাবল বুকিং এড়াতে)
  if (order.shipment.parcelId) return;

  await prisma.shipment.update({
    where: { orderId },
    data: { partner },
  });

  const now = new Date();
  const meta = await getSellerShippingMeta(profile.id);
  const previous = meta.shipments[orderId];
  meta.shipments[orderId] = {
    cost: previous?.cost ?? 0,
    labelGeneratedAt: previous?.labelGeneratedAt ?? null,
    failedReason: previous?.failedReason ?? null,
    history: [
      ...(previous?.history ?? []),
      {
        status: order.shipment.status,
        note: `কুরিয়ার পরিবর্তন: ${courier.name}`,
        at: now.toISOString(),
      },
    ],
  };
  await saveMeta(profile.id, meta);

  revalidatePath("/seller/shipping");
  revalidatePath(`/seller/shipping/label/${orderId}`);
}

export async function updateSellerShipmentStatus(orderId: string, formData: FormData) {
  const profile = await requireSeller();
  const status = String(formData.get("status") ?? "").trim();
  if (!isShipmentStatus(status)) return;
  // সেলার নিজে ডেলিভারি সম্পন্ন/ফেরত ঘোষণা করতে পারবে না — শুধু কুরিয়ার API করে
  if (["DELIVERED", "RETURNED", "DELIVERY_FAILED"].includes(status)) return;

  const order = await prisma.order.findFirst({
    where: { id: orderId, sellerId: profile.id, parentId: { not: null } },
    select: { id: true, orderNumber: true, shipment: true },
  });
  if (!order?.shipment) return;

  const reason = String(formData.get("failedReason") ?? "").trim();
  const note =
    String(formData.get("note") ?? "").trim() ||
    (status === "RETURNED" ? reason || "ডেলিভারি ব্যর্থ হয়েছে" : "");
  const now = new Date();

  await prisma.shipment.update({
    where: { orderId },
    data: {
      status,
      deliveredAt: status === "DELIVERED" ? now : null,
      shippedAt: status === "PENDING" ? null : (order.shipment.shippedAt ?? now),
    },
  });

  await applyShipmentStatusToOrder(orderId, status);

  const meta = await getSellerShippingMeta(profile.id);
  const previous = meta.shipments[orderId];
  meta.shipments[orderId] = {
    cost: previous?.cost ?? 0,
    labelGeneratedAt: previous?.labelGeneratedAt ?? null,
    failedReason: status === "RETURNED" ? note : null,
    history: [
      ...(previous?.history ?? []),
      {
        status,
        note: note || `স্ট্যাটাস ${status}`,
        at: now.toISOString(),
      },
    ],
  };
  await saveMeta(profile.id, meta);
  revalidatePath("/seller/shipping");
}

export async function generateShippingLabel(orderId: string) {
  const profile = await requireSeller();

  const order = await prisma.order.findFirst({
    where: { id: orderId, sellerId: profile.id, parentId: { not: null } },
    select: { id: true, shipment: true },
  });
  if (!order?.shipment) return;

  const now = new Date();
  const meta = await getSellerShippingMeta(profile.id);
  const previous = meta.shipments[orderId];
  meta.shipments[orderId] = {
    cost: previous?.cost ?? 0,
    labelGeneratedAt: now.toISOString(),
    failedReason: previous?.failedReason ?? null,
    history: [
      ...(previous?.history ?? []),
      {
        status: order.shipment.status,
        note: "শিপিং লেবেল তৈরি হয়েছে",
        at: now.toISOString(),
      },
    ],
  };
  await saveMeta(profile.id, meta);

  revalidatePath("/seller/shipping");
  redirect(`/seller/shipping/label/${orderId}`);
}

export async function retryFailedDelivery(orderId: string, formData: FormData) {
  const profile = await requireSeller();

  const order = await prisma.order.findFirst({
    where: { id: orderId, sellerId: profile.id, parentId: { not: null } },
    select: { id: true, shipment: true },
  });
  if (!order?.shipment) return;

  const note =
    String(formData.get("note") ?? "").trim() || "ব্যর্থ ডেলিভারি আবার পাঠানো হচ্ছে";
  const now = new Date();

  await prisma.shipment.update({
    where: { orderId },
    data: { status: "IN_TRANSIT", deliveredAt: null },
  });

  const meta = await getSellerShippingMeta(profile.id);
  const previous = meta.shipments[orderId];
  meta.shipments[orderId] = {
    cost: previous?.cost ?? 0,
    labelGeneratedAt: previous?.labelGeneratedAt ?? null,
    failedReason: null,
    history: [
      ...(previous?.history ?? []),
      { status: "IN_TRANSIT", note, at: now.toISOString() },
    ],
  };
  await saveMeta(profile.id, meta);
  revalidatePath("/seller/shipping");
}

// RedX ডেলিভারি API থেকে চার্জ হিসাব করে ফেরত দেয় (ম্যানুয়াল টাইপ এড়াতে)
export async function fetchRedXCharge(orderId: string, weightKg?: number): Promise<{ charge: number | null; error?: string }> {
  const profile = await requireSeller();

  const order = await prisma.order.findFirst({
    where: { id: orderId, sellerId: profile.id, parentId: { not: null } },
    select: { id: true, total: true, parent: { select: { shippingAddress: true } } },
  });
  if (!order) return { charge: null, error: "অর্ডার খুঁজে পাওয়া যায়নি" };

  const couriers = await getDeliveryCouriers();
  const courier = couriers.find((c) => c.id === "REDX" && c.active);
  if (!courier || !courier.apiKey) {
    return { charge: null, error: "RedX API কী সেট করা নেই" };
  }

  try {
    const target = await resolveRedxStoreAndArea(
      courier,
      order.parent?.shippingAddress ?? ""
    );
    if ("error" in target) return { charge: null, error: target.error };

    const { deliveryCharge, codCharge } = await redxCharge(courier.apiBaseUrl, courier.apiKey, {
      deliveryAreaId: target.area.id,
      pickupAreaId: target.store.area_id,
      weight: weightKg && weightKg > 0 ? weightKg : 1,
      codAmount: Number(order.total ?? 0),
    });

    return { charge: deliveryCharge + codCharge };
  } catch (e) {
    return { charge: null, error: e instanceof Error ? e.message : "চার্জ হিসাব করা যায়নি" };
  }
}

// কুরিয়ার API থেকে সর্বশেষ ট্র্যাকিং নিয়ে অর্ডার কোথায় আছে তা আপডেট করে
export async function refreshShipmentTracking(orderId: string) {
  const profile = await requireSeller();

  const order = await prisma.order.findFirst({
    where: { id: orderId, sellerId: profile.id, parentId: { not: null } },
    select: { id: true, orderNumber: true, shipment: true },
  });
  if (!order?.shipment) return;

  const result = await syncShipmentTracking(orderId);

  if (!result.ok && result.error) {
    await appendShippingHistory(profile.id, orderId, {
      status: order.shipment.status,
      note: `কুরিয়ার আপডেট ব্যর্থ: ${result.error}`,
      at: new Date().toISOString(),
    });
  }

  revalidatePath("/seller/shipping");
  revalidatePath(`/seller/shipping/track/${orderId}`);
  revalidatePath(`/seller/shipping/${orderId}`);
  revalidatePath("/admin/orders");
}
