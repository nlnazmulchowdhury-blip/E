import { prisma } from "@/lib/prisma";

const H24 = 24 * 60 * 60 * 1000;
const H48 = 48 * 60 * 60 * 1000;
const H72 = 72 * 60 * 60 * 1000;

export function slaAgeMs(createdAt: Date | string) {
  return Date.now() - new Date(createdAt).getTime();
}

export type SlaLevel = "ok" | "warn" | "miss" | "cancel";

export function slaLevel(createdAt: Date | string): SlaLevel {
  const age = slaAgeMs(createdAt);
  if (age >= H72) return "cancel";
  if (age >= H48) return "miss";
  if (age >= H24) return "warn";
  return "ok";
}

export function slaMessage(createdAt: Date | string): string {
  const age = slaAgeMs(createdAt);
  const hours = Math.floor(age / (60 * 60 * 1000));
  if (age >= H72) return "SLA Miss — অর্ডার অটো ক্যানসেল হয়েছে";
  if (age >= H48) return `SLA Miss হইছে (${hours} ঘণ্টা হইয়া গেছে)`;
  if (age >= H24) return `${hours} ঘণ্টা হইয়া গেছে, এখনো প্যাক করো নাই, ${48 - hours} ঘণ্টা বাকি`;
  return `${hours} ঘণ্টা হইছে`;
}

// Auto-cancel + penalty enforcement. Call on orders page load.
export async function enforceOrderSla() {
  const now = new Date();
  const cutoff72 = new Date(now.getTime() - H72);
  const cutoff48 = new Date(now.getTime() - H48);

  // 72h auto-cancel
  const toCancel = await prisma.order.findMany({
    where: {
      parentId: { not: null },
      slaAutoCancelled: false,
      status: { in: ["PENDING", "CONFIRMED", "PROCESSING", "PACKED"] },
      createdAt: { lte: cutoff72 },
    },
    include: { items: true, parent: { select: { userId: true } } },
  });

  for (const order of toCancel) {
    try {
      await prisma.$transaction(async (tx) => {
        await tx.order.update({
          where: { id: order.id },
          data: {
            status: "CANCELLED",
            cancellationCategory: "SELLER_CANCELLED",
            cancelledBy: "SYSTEM",
            customerResponsible: false,
            cancellationReason: "সেলার ৭২ ঘণ্টার ভিতরে প্যাক করেনি — অটো ক্যানসেল",
            adminVerificationStatus: "PENDING",
            slaAutoCancelled: true,
          },
        });
        await tx.orderStatusHistory.create({
          data: {
            orderId: order.id,
            fromStatus: order.status,
            toStatus: "CANCELLED",
            changedByRole: "SYSTEM",
            note: "SLA 72h — অটো ক্যানসেল",
          },
        });
        for (const item of order.items) {
          const rows = await tx.inventory.findMany({ where: { productId: item.productId } });
          const variantRows = rows.filter((r) => r.variantId !== null);
          if (item.variantId !== null) {
            await tx.inventory.updateMany({
              where: { productId: item.productId, variantId: item.variantId },
              data: { stock: { increment: item.quantity } },
            });
          } else if (variantRows.length > 0) {
            // restore to first variant row
            await tx.inventory.update({
              where: { id: variantRows[0].id },
              data: { stock: { increment: item.quantity } },
            });
          } else {
            await tx.inventory.updateMany({
              where: { productId: item.productId, variantId: null },
              data: { stock: { increment: item.quantity } },
            });
          }
        }
        const customerUserId = order.parent?.userId ?? order.userId;
        await tx.notification.create({
          data: {
            userId: customerUserId,
            title: "অর্ডার বাতিল",
            message: `সেলার মাল পাঠায় নাই, আপনার অর্ডার ${order.orderNumber} বাতিল করা হইছে।`,
          },
        });
      });
    } catch (e) {
      console.error("SLA cancel failed", order.id, e);
    }
  }

  // 48h penalty (once)
  const toPenalize = await prisma.order.findMany({
    where: {
      parentId: { not: null },
      slaPenaltyApplied: false,
      slaAutoCancelled: false,
      status: { in: ["PENDING", "CONFIRMED", "PROCESSING", "PACKED"] },
      createdAt: { lte: cutoff48 },
    },
    select: { id: true, sellerId: true },
  });

  for (const order of toPenalize) {
    if (!order.sellerId) continue;
    try {
      await prisma.$transaction(async (tx) => {
        const seller = await tx.sellerProfile.findUnique({ where: { id: order.sellerId! } });
        if (seller) {
          const newBalance = Number(seller.balance) - 10;
          await tx.sellerProfile.update({
            where: { id: seller.id },
            data: { balance: newBalance },
          });
        }
        await tx.order.update({
          where: { id: order.id },
          data: { slaPenaltyApplied: true },
        });
      });
    } catch (e) {
      console.error("SLA penalty failed", order.id, e);
    }
  }
}
