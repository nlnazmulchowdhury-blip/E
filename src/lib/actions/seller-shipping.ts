"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import {
  generateTrackingCode,
  SHIPMENT_STATUSES,
  type ShipmentStatus,
} from "@/lib/shipping";
import { getSellerShippingMeta, sellerShippingKey } from "@/lib/seller-shipping";
import { getDeliveryCouriers } from "@/lib/delivery-couriers";
import type { SellerShippingMeta } from "@/lib/shipping";

export type ShippingState = {
  errors?: Record<string, string[]>;
  message?: string;
};

async function requireSeller() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const profile = await prisma.sellerProfile.findUnique({
    where: { userId: session.user.id },
    include: { shop: true },
  });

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
  const trackingCode = trackingInput || generateTrackingCode(partner);

  const costRaw = String(formData.get("cost") ?? "").trim();
  const cost = costRaw ? Number(costRaw) : 0;
  if (!Number.isFinite(cost) || cost < 0) {
    return { errors: { cost: ["সঠিক শিপিং খরচ দিন"] } };
  }

  const order = await prisma.order.findFirst({
    where: { id: orderId, sellerId: profile.id, parentId: { not: null } },
    select: { id: true, orderNumber: true, shipment: true },
  });
  if (!order) {
    return { errors: { orderId: ["অর্ডারটি আপনার শপের নয় বা খুঁজে পাওয়া যায়নি"] } };
  }

  const now = new Date();
  await prisma.shipment.upsert({
    where: { orderId },
    create: {
      orderId,
      partner,
      trackingCode,
      status: "PICKED_UP",
      shippedAt: now,
    },
    update: {
      partner,
      trackingCode,
      status: "PICKED_UP",
      shippedAt: now,
      deliveredAt: null,
    },
  });

  const meta = await getSellerShippingMeta(profile.id);
  const previous = meta.shipments[orderId];
  meta.shipments[orderId] = {
    cost,
    labelGeneratedAt: null,
    failedReason: null,
    history: [
      ...(previous?.history ?? []),
      {
        status: "PICKED_UP",
        note: `${courier.name} • ${trackingCode}`,
        at: now.toISOString(),
      },
    ],
  };
  await saveMeta(profile.id, meta);

  revalidatePath("/seller/shipping");
  revalidatePath(`/seller/shipping/label/${orderId}`);
  return {
    message: `${order.orderNumber} — ${courier.name}-এ পাঠানো হয়েছে। ট্র্যাকিং: ${trackingCode}`,
  };
}

// আগে তৈরি শিপমেন্টের কুরিয়ার বদল — সেলার অন্য ডেলিভারি প্লাটফর্মে পাঠাতে পারবে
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
