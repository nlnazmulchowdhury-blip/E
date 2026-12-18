import { prisma } from "@/lib/prisma";
import {
  computeParentStatus,
  ALLOWED_TRANSITIONS,
  ORDER_FLOW,
  isOrderClosedLike,
  type OrderStatus,
} from "@/lib/order-status";

type TxClient = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

export type StatusActorRole = "ADMIN" | "STAFF" | "SELLER" | "CUSTOMER" | "SYSTEM";

export type StatusActor = {
  userId?: string | null;
  role: StatusActorRole;
  note?: string | null;
  // কুরিয়ার কনফার্মেশন/অ্যাডমিন ওভাররাইড — ধাপ লাফিয়ে এগোতে পারে
  forced?: boolean;
};

export type ChangeStatusResult = {
  ok: boolean;
  error?: string;
  parentId?: string;
  sellerId?: string | null;
  from?: OrderStatus;
  to?: OrderStatus;
};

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
    let remaining = quantity;
    for (const row of variantRows) {
      if (remaining <= 0) break;
      await tx.inventory.update({
        where: { id: row.id },
        data: { stock: { increment: remaining } },
      });
      remaining = 0;
    }
    return;
  }
  await tx.inventory.updateMany({
    where: { productId, variantId: null },
    data: { stock: { increment: quantity } },
  });
}

async function recomputeParent(tx: TxClient, parentId: string) {
  const subs = await tx.order.findMany({
    where: { parentId },
    select: { status: true },
  });
  const parentStatus = computeParentStatus(subs.map((s) => s.status as OrderStatus));
  const parent = await tx.order.update({
    where: { id: parentId },
    data: { status: parentStatus },
  });

  // Rule: পেমেন্ট সফল/ডেলিভার হওয়ার আগে Paid নয় — COD হলে সব সাব-অর্ডার
  // ডেলিভার হওয়ার পরই Parent PAID হয়
  if (parentStatus === "DELIVERED") {
    try {
      await tx.user.update({
        where: { id: parent.userId },
        data: {
          successfulDeliveries: { increment: 1 },
          consecutiveCustomerRejections: 0,
        },
      });
    } catch {
      // ignore if user model missing in tests
    }
  }
  if (parentStatus === "DELIVERED" && parent.paymentMethod === "COD") {
    await tx.order.update({
      where: { id: parentId },
      data: { paymentStatus: "PAID" },
    });
    await tx.payment.updateMany({
      where: { orderId: parentId },
      data: { status: "PAID" },
    });
    await tx.transaction.updateMany({
      where: { orderId: parentId, type: "PAYMENT" },
      data: { status: "COMPLETED" },
    });
  }

  if (parentStatus === "REFUNDED") {
    await tx.order.update({
      where: { id: parentId },
      data: { paymentStatus: "REFUNDED" },
    });
    await tx.payment.updateMany({
      where: { orderId: parentId },
      data: { status: "REFUNDED" },
    });
    const refundRef = `ref-${parent.orderNumber}`;
    const existingRefund = await tx.transaction.findUnique({
      where: { reference: refundRef },
      select: { id: true },
    });
    if (!existingRefund) {
      await tx.transaction.create({
        data: {
          reference: refundRef,
          type: "REFUND",
          amount: parent.total ? Number(parent.total) : 0,
          method: parent.paymentMethod ?? "COD",
          status: "COMPLETED",
          description: `Refund for ${parent.orderNumber}`,
          orderId: parentId,
          userId: parent.userId,
        },
      });
    }
  }

  return parentStatus;
}

/**
 * একমাত্র জায়গা যেখান থেকে অর্ডার স্ট্যাটাস বদলায়।
 * অ্যাডমিন/সেলার অ্যাকশন, কুরিয়ার সিঙ্ক আর ওয়েবহুক — সবাই এটি ব্যবহার করে।
 * forced=false হলে ALLOWED_TRANSITIONS মেনে চলে; forced=true (SYSTEM/কুরিয়ার) ধাপ লাফাতে পারে।
 */
export async function changeOrderStatus(params: {
  orderId: string;
  status: OrderStatus;
  actor: StatusActor;
}): Promise<ChangeStatusResult> {
  const { orderId, status, actor } = params;

  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) return { ok: false, error: "অর্ডার পাওয়া যায়নি" };
  if (!order.parentId) return { ok: false, error: "শুধু সাব-অর্ডারের স্ট্যাটাস বদলানো যায়" };
  const parentId = order.parentId;

  const fromStatus = order.status as OrderStatus;
  if (fromStatus === status) {
    return { ok: true, parentId, sellerId: order.sellerId, from: fromStatus, to: status };
  }

  const allowed = ALLOWED_TRANSITIONS[fromStatus]?.includes(status) === true;
  // forced মানে ধাপ লাফিয়ে সামনে এগোনো যাবে — পেছনে বা অসম্ভব দিকে নয়
  const fromIndex = ORDER_FLOW.indexOf(fromStatus as (typeof ORDER_FLOW)[number]);
  const toIndex = ORDER_FLOW.indexOf(status as (typeof ORDER_FLOW)[number]);
  const forwardJump = fromIndex >= 0 && toIndex > fromIndex;
  if (!allowed && !(actor.forced && forwardJump)) {
    return {
      ok: false,
      error: `${fromStatus} থেকে ${status} করা যায় না`,
      parentId,
      sellerId: order.sellerId,
    };
  }

  const toStatus = status;

  await prisma.$transaction(async (tx) => {
    const cancelData: any =
      toStatus === "CANCELLED"
        ? {
            cancellationCategory:
              actor.role === "CUSTOMER"
                ? "CUSTOMER_CANCELLED"
                : actor.role === "SELLER"
                ? "SELLER_CANCELLED"
                : "OTHER",
            cancelledBy: actor.role,
            customerResponsible: actor.role === "CUSTOMER",
            cancellationReason: actor.note ?? null,
            adminVerificationStatus: "PENDING",
          }
        : {};
    await tx.order.update({
      where: { id: orderId },
      data: { status: toStatus, ...cancelData },
    });

    // Status History — কে, কখন, কী থেকে কী তে
    await tx.orderStatusHistory.create({
      data: {
        orderId,
        fromStatus,
        toStatus,
        changedByUserId: actor.userId ?? null,
        changedByRole: actor.role,
        note: actor.note ?? null,
      },
    });

    if (toStatus === "SHIPPED") {
      await tx.shipment.updateMany({
        where: { orderId },
        data: { status: "IN_TRANSIT", shippedAt: new Date() },
      });
    }

    if (toStatus === "DELIVERED") {
      await tx.shipment.updateMany({
        where: { orderId },
        data: { status: "DELIVERED", deliveredAt: new Date() },
      });

      // ডেলিভারি হলেই সেলারের আয় ব্যালেন্সে যোগ হয়: subtotal − কমিশন
      if (order.sellerId) {
        const commissionAgg = await tx.commission.aggregate({
          _sum: { amount: true },
          where: { orderId },
        });
        const commissionTotal = Number(commissionAgg._sum.amount ?? 0);
        const earnings = Number(order.subtotal) - commissionTotal;
        const commissionRef = `comm-${order.orderNumber}`;

        await tx.commission.updateMany({
          where: { orderId },
          data: { status: "PAID", paidAt: new Date() },
        });
        const existingCommission = await tx.transaction.findUnique({
          where: { reference: commissionRef },
          select: { id: true },
        });
        if (!existingCommission) {
          if (earnings > 0) {
            await tx.sellerProfile.update({
              where: { id: order.sellerId },
              data: { balance: { increment: earnings } },
            });
          }
          await tx.transaction.create({
            data: {
              reference: commissionRef,
              type: "COMMISSION",
              amount: commissionTotal,
              method: "INHOUSE",
              status: "COMPLETED",
              description: `Commission for ${order.orderNumber}`,
              orderId,
              sellerId: order.sellerId,
            },
          });
        }
      }
    }

    if (toStatus === "RETURNED") {
      await tx.shipment.updateMany({
        where: { orderId },
        data: { status: "RETURNED" },
      });

      // ডেলিভারের পর রিটার্ন — আগে ক্রেডিট করা আয় ব্যালেন্স থেকে ফেরত নেওয়া হয়
      if (fromStatus === "DELIVERED" && order.sellerId) {
        const commissionAgg = await tx.commission.aggregate({
          _sum: { amount: true },
          where: { orderId },
        });
        const commissionTotal = Number(commissionAgg._sum.amount ?? 0);
        const earnings = Number(order.subtotal) - commissionTotal;

        await tx.commission.updateMany({
          where: { orderId },
          data: { status: "PENDING", paidAt: null },
        });
        if (earnings > 0) {
          await tx.sellerProfile.update({
            where: { id: order.sellerId },
            data: { balance: { decrement: earnings } },
          });
        }
      }
    }

    if (toStatus === "CANCELLED") {
      const items = await tx.orderItem.findMany({ where: { orderId } });
      for (const item of items) {
        await restoreStock(tx, item.productId, item.variantId, item.quantity);
      }
    }

    if ((actor.role === "ADMIN" || actor.role === "STAFF") && actor.userId) {
      await tx.auditLog.create({
        data: {
          adminId: actor.userId,
          action: "STATUS_CHANGE",
          entity: "ORDER",
          entityId: orderId,
          details: {
            from: fromStatus,
            to: toStatus,
            note: actor.note ?? null,
            forced: actor.forced === true,
          },
        },
      });
    }

    const parentStatus = await recomputeParent(tx, parentId);
    await tx.orderStatusHistory.create({
      data: {
        orderId: parentId,
        fromStatus: order.status,
        toStatus: parentStatus,
        changedByRole: "SYSTEM",
        note: `সাব-অর্ডার ${order.orderNumber} → ${toStatus}`,
      },
    });
  });

  return { ok: true, parentId, sellerId: order.sellerId, from: fromStatus, to: toStatus };
}

export function isFinalOrderStatus(status: string) {
  return isOrderClosedLike(status);
}
