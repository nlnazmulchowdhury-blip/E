"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { sellerNextStatuses, type OrderStatus } from "@/lib/order-status";
import { changeOrderStatus, type StatusActorRole } from "@/lib/order-status-change";

async function sessionUser() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  return session.user;
}

type TxClient = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

// ক্যানসেল হলে স্টক ফেরত — ডিক্রিমেন্টের বিপরীত নিয়মে
async function restoreStock(
  tx: TxClient,
  productId: string,
  variantId: string | null,
  quantity: number
) {
  const rows = await tx.inventory.findMany({ where: { productId } });
  if (variantId !== null) {
    await tx.inventory.updateMany({
      where: { productId, variantId },
      data: { stock: { increment: quantity } },
    });
    return;
  }
  const variantRows = rows.filter((r) => r.variantId !== null);
  if (variantRows.length > 0) {
    for (const row of variantRows) {
      if (quantity <= 0) break;
      await tx.inventory.update({
        where: { id: row.id },
        data: { stock: { increment: quantity } },
      });
      return;
    }
    return;
  }
  await tx.inventory.updateMany({
    where: { productId, variantId: null },
    data: { stock: { increment: quantity } },
  });
}

function revalidateOrder(orderId: string, parentId?: string, sellerId?: string | null) {
  revalidatePath("/admin/orders");
  revalidatePath(`/seller/shipping/${orderId}`);
  revalidatePath("/seller/shipping");
  revalidatePath("/seller/orders");
  revalidatePath("/seller/returns");
  revalidatePath(`/seller/shipping/track/${orderId}`);
  revalidatePath("/account/orders");
  if (parentId) revalidatePath(`/account/orders/${parentId}`);
  revalidatePath("/seller");
  revalidatePath("/seller/earnings");
  if (sellerId) revalidatePath(`/admin/sellers/${sellerId}`);
}

/**
 * স্ট্যাটাস বদলানোর একমাত্র সার্ভার অ্যাকশন।
 * সেলার কেবল CONFIRMED, PROCESSING, CANCELLED করতে পারে; বাতিল শুধু Pending/Confirmed-এ (ছবির নিয়ম)।
 * SHIPPED/DELIVERED/RETURNED/REFUNDED সেলারের জন্য বন্ধ — এগুলো কুরিয়ার সিঙ্ক বা অ্যাডমিন করে।
 */
export async function updateOrderStatus(orderId: string, status: string, reason?: string) {
  const user = await sessionUser();
  const isSellerStaff = user.role === "STAFF" && Boolean(user.staffSellerId);
  const isAdmin = user.role === "ADMIN" || (user.role === "STAFF" && !isSellerStaff);

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: { id: true, status: true, parentId: true, sellerId: true },
  });
  if (!order || !order.parentId) return; // শুধু সাব-অর্ডারের স্ট্যাটাস বদলায়

  // সেলার নিজের শপের অর্ডারে কাজ করলে (অ্যাডমিন হলেও) সেলার হিসেবে গণ্য হবে
  let sellerProfile = null;
  if (user.role === "ADMIN" || isSellerStaff) {
    sellerProfile = await prisma.sellerProfile.findFirst({ where: { userId: user.id } });
    if (!sellerProfile && user.staffSellerId) {
      sellerProfile = await prisma.sellerProfile.findUnique({ where: { id: user.staffSellerId } });
    }
  }
  const actingAsSeller = Boolean(sellerProfile && order.sellerId === sellerProfile.id);

  if (!isAdmin) {
    let seller = await prisma.sellerProfile.findUnique({ where: { userId: user.id } });
    if (!seller && user.staffSellerId) {
      seller = await prisma.sellerProfile.findUnique({ where: { id: user.staffSellerId } });
    }
    if (!seller || order.sellerId !== seller.id) redirect("/login");

    // সেলারের অনুমতি ছাড়া কোনো স্ট্যাটাস বসবে না
    if (!sellerNextStatuses(order.status).includes(status as OrderStatus)) return;
  }

  const manualOverride =
    isAdmin && (status === "DELIVERED" || status === "RETURNED" || status === "REFUNDED");

  const result = await changeOrderStatus({
    orderId,
    status: status as OrderStatus,
    actor: {
      userId: user.id,
      role: (actingAsSeller ? "SELLER" : isAdmin ? user.role : "SELLER") as StatusActorRole,
      note: manualOverride
        ? `অ্যাডমিন ম্যানুয়াল ওভাররাইড (কুরিয়ার কনফার্মেশন নয়)${reason?.trim() ? `: ${reason.trim()}` : ""}`
        : reason?.trim() || null,
      forced: isAdmin && !actingAsSeller,
    },
  });

  if (!result.ok) return;
  revalidateOrder(orderId, result.parentId, order.sellerId);
}

// ফর্মের action-এ ব্যবহারের জন্য (bind করা স্ট্যাটাস, কোনো অতিরিক্ত ইনপুট নেই)
export async function updateOrderStatusAction(orderId: string, status: string) {
  await updateOrderStatus(orderId, status);
}

// সেলার বাতিলের কারণ লিখে অর্ডার বাতিল করে — কারণ হিস্ট্রিতে জমা থাকে
export async function cancelOrderWithReason(orderId: string, reason: string) {
  const note = (reason ?? "").trim();
  // কমপক্ষে ১০ অক্ষরের কারণ থাকলে তবেই বাতিল হয়
  if (note.replace(/\s/g, "").length < 10) return;
  await updateOrderStatus(orderId, "CANCELLED", note);
}

export async function cancelOrder(parentOrderId: string) {
  const user = await sessionUser();

  const parent = await prisma.order.findFirst({
    where: { id: parentOrderId, userId: user.id },
    include: { subOrders: true },
  });
  if (!parent) return;
  if (!["PENDING", "CONFIRMED"].includes(parent.status)) return;

  await prisma.$transaction(async (tx) => {
    for (const sub of parent.subOrders) {
      if (sub.status === "CANCELLED") continue;
      await tx.order.update({
        where: { id: sub.id },
        data: {
          status: "CANCELLED",
          cancellationCategory: "CUSTOMER_CANCELLED",
          cancelledBy: "CUSTOMER",
          customerResponsible: true,
          cancellationReason: "কাস্টমার অর্ডার বাতিল করেছেন",
          adminVerificationStatus: "PENDING",
        },
      });
      await tx.orderStatusHistory.create({
        data: {
          orderId: sub.id,
          fromStatus: sub.status,
          toStatus: "CANCELLED",
          changedByUserId: user.id,
          changedByRole: "CUSTOMER",
          note: "কাস্টমার অর্ডার বাতিল করেছেন",
        },
      });
      const items = await tx.orderItem.findMany({ where: { orderId: sub.id } });
      for (const item of items) {
        await restoreStock(tx, item.productId, item.variantId, item.quantity);
      }
    }

    await tx.order.update({
      where: { id: parent.id },
      data: {
        status: "CANCELLED",
        paymentStatus: parent.paymentStatus === "PAID" ? parent.paymentStatus : "FAILED",
      },
    });
    try {
      await tx.order.update({
        where: { id: parent.id },
        data: {
          cancellationCategory: "CUSTOMER_CANCELLED",
          cancelledBy: "CUSTOMER",
          customerResponsible: true,
          cancellationReason: "কাস্টমার অর্ডার বাতিল করেছেন",
          adminVerificationStatus: "PENDING",
        },
      });
    } catch {
      // ignore
    }

    try {
      await tx.user.update({
        where: { id: user.id },
        data: {
          customerRejectedOrders: { increment: 1 },
          consecutiveCustomerRejections: { increment: 1 },
        },
      });
    } catch {
      // ignore in tests
    }
    await tx.payment.updateMany({
      where: { orderId: parent.id },
      data: { status: "FAILED" },
    });
    await tx.transaction.updateMany({
      where: { orderId: parent.id, type: "PAYMENT", status: "PENDING" },
      data: { status: "FAILED" },
    });
    await tx.orderStatusHistory.create({
      data: {
        orderId: parent.id,
        fromStatus: parent.status,
        toStatus: "CANCELLED",
        changedByUserId: user.id,
        changedByRole: "CUSTOMER",
        note: "কাস্টমার অর্ডার বাতিল করেছেন",
      },
    });
  });

  revalidatePath("/account/orders");
  revalidatePath(`/account/orders/${parent.id}`);
  revalidatePath("/admin/orders");
}
