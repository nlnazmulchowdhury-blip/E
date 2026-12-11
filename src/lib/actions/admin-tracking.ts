"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdminOrStaff } from "@/lib/permissions";
import { syncShipmentTracking } from "@/lib/courier-sync";

// অ্যাডমিন যেকোনো শিপমেন্টের কুরিয়ার আপডেট এখনই আনতে পারে
export async function syncOrderTrackingAdmin(orderId: string) {
  await requireAdminOrStaff("orders");

  const shipment = await prisma.shipment.findUnique({
    where: { orderId },
    select: { orderId: true },
  });
  if (!shipment) return;

  await syncShipmentTracking(orderId);

  revalidatePath("/admin/orders");
  revalidatePath("/seller/orders");
  revalidatePath(`/seller/orders/${orderId}`);
  revalidatePath("/seller/shipping");
  revalidatePath("/account/orders");
}
