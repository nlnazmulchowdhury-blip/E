"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

export type ReturnActionState = { error?: string; message?: string };

export async function createReturnRequest(
  _prevState: ReturnActionState,
  formData: FormData
): Promise<ReturnActionState> {
  const session = await auth();
  if (!session?.user?.id) return { error: "Unauthorized" };

  const orderItemId = String(formData.get("orderItemId") ?? "").trim();
  const reason = String(formData.get("reason") ?? "").trim();
  const details = String(formData.get("details") ?? "").trim();
  const requestType = String(formData.get("requestType") ?? "REFUND");
  const imagesRaw = String(formData.get("images") ?? "");

  if (!orderItemId) return { error: "প্রোডাক্ট নির্বাচন করুন" };
  if (reason.length < 3) return { error: "রিটার্নের কারণ লিখুন" };

  const item = await prisma.orderItem.findUnique({
    where: { id: orderItemId },
    include: { order: { select: { id: true, parentId: true, userId: true, status: true } } },
  });
  if (!item || item.order.userId !== session.user.id) {
    return { error: "অর্ডার আইটেম খুঁজে পাওয়া যায়নি" };
  }
  if (item.order.status !== "DELIVERED") {
    return { error: "ডেলিভারি সম্পন্ন হওয়ার পরেই রিটার্ন রিকোয়েস্ট করা যাবে" };
  }

  const existing = await prisma.returnRequest.findUnique({ where: { orderItemId } });
  if (existing) return { error: "এই প্রোডাক্টের রিটার্ন রিকোয়েস্ট আগেই আছে" };

  const images = imagesRaw
    .split(/[\n,]/)
    .map((s) => s.trim())
    .filter((s) => /^https?:\/\//i.test(s))
    .slice(0, 5);

  await prisma.returnRequest.create({
    data: {
      orderId: item.orderId,
      orderItemId,
      userId: session.user.id,
      reason,
      details: details || null,
      images,
      requestType: requestType === "REPLACEMENT" ? "REPLACEMENT" : "REFUND",
      status: "REQUESTED",
    },
  });

  if (item.order.parentId) revalidatePath(`/account/orders/${item.order.parentId}`);
  revalidatePath("/seller/returns");
  return { message: "রিটার্ন রিকোয়েস্ট জমা হয়েছে" };
}

export async function appealReturnRequest(
  _prevState: ReturnActionState,
  formData: FormData
): Promise<ReturnActionState> {
  const session = await auth();
  if (!session?.user?.id) return { error: "Unauthorized" };

  const requestId = String(formData.get("requestId") ?? "").trim();
  const appealNote = String(formData.get("appealNote") ?? "").trim();
  if (!requestId) return { error: "রিটার্ন রিকোয়েস্ট খুঁজে পাওয়া যায়নি" };
  if (appealNote.length < 3) return { error: "আপিলের কারণ লিখুন" };

  const request = await prisma.returnRequest.findUnique({
    where: { id: requestId },
    include: { order: { select: { parentId: true } } },
  });
  if (!request || request.userId !== session.user.id) {
    return { error: "রিটার্ন রিকোয়েস্ট খুঁজে পাওয়া যায়নি" };
  }
  if (request.status !== "REJECTED") {
    return { error: "শুধু বাতিল হওয়া রিটার্নে আপিল করা যায়" };
  }
  if (request.appealed) return { error: "ইতিমধ্যে অ্যাডমিনের কাছে আপিল করা হয়েছে" };

  await prisma.returnRequest.update({
    where: { id: requestId },
    data: { appealed: true, appealNote },
  });

  if (request.order.parentId) revalidatePath(`/account/orders/${request.order.parentId}`);
  revalidatePath("/admin/returns");
  revalidatePath("/seller/returns");
  return { message: "আপিল অ্যাডমিনের কাছে পাঠানো হয়েছে" };
}
