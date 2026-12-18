import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { epsCheckStatus } from "@/lib/payments/eps";

function appUrl() {
  return (process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const orderIdParam = searchParams.get("orderId") || searchParams.get("valueA") || "";
  let merchantTxnId =
    searchParams.get("merchantTransactionId") ||
    searchParams.get("merchantTransactonId") ||
    searchParams.get("MerchantTransactionId") ||
    "";

  const resultHint = (
    searchParams.get("result") ||
    searchParams.get("status") ||
    searchParams.get("Status") ||
    ""
  ).toLowerCase();

  // Resolve order
  let order: any = null;
  if (orderIdParam) {
    order = await prisma.order.findUnique({
      where: { id: orderIdParam },
      include: { payment: true },
    });
  }
  if (!order && merchantTxnId) {
    const payment = await prisma.payment.findFirst({
      where: { transactionId: merchantTxnId },
      include: { order: true },
    });
    if (payment?.orderId) {
      order = await prisma.order.findUnique({
        where: { id: payment.orderId },
        include: { payment: true },
      });
    }
  }

  if (!order || !order.payment) {
    return NextResponse.redirect(`${appUrl()}/account/orders?payment=not-found`);
  }

  if (!merchantTxnId && order.payment.transactionId) {
    merchantTxnId = order.payment.transactionId;
  }

  // Idempotency: already paid
  if (order.payment.status === "PAID") {
    return NextResponse.redirect(`${appUrl()}/account/orders/${order.id}?payment=success`, 303);
  }

  // পেমেন্ট ক্যানসেল/ফেইল হলে অর্ডার বাতিল হবে না — স্টক ও কার্ট ফেরত দিয়ে চেকআউট পেজে নিয়ে যাই
  if (resultHint === "fail" || resultHint === "failed" || resultHint === "cancel" || resultHint === "cancelled") {
    const fullOrder = await prisma.order.findUnique({
      where: { id: order.id },
      include: { subOrders: { include: { items: true } }, payment: true },
    });
    await prisma.$transaction(async (tx) => {
      for (const sub of fullOrder?.subOrders ?? []) {
        for (const item of sub.items ?? []) {
          if (item.variantId) {
            await tx.inventory.updateMany({
              where: { productId: item.productId, variantId: item.variantId },
              data: { stock: { increment: item.quantity } },
            });
          } else {
            await tx.inventory.updateMany({
              where: { productId: item.productId, variantId: null },
              data: { stock: { increment: item.quantity } },
            });
          }
          const existingCartItem = await tx.cartItem.findFirst({
            where: { userId: order.userId, productId: item.productId, variantId: item.variantId },
          });
          if (existingCartItem) {
            await tx.cartItem.update({
              where: { id: existingCartItem.id },
              data: { quantity: { increment: item.quantity } },
            });
          } else {
            await tx.cartItem.create({
              data: {
                userId: order.userId,
                productId: item.productId,
                variantId: item.variantId,
                color: item.color,
                size: item.size,
                quantity: item.quantity,
              },
            });
          }
        }
      }
      await tx.payment.update({ where: { orderId: order.id }, data: { status: "FAILED" } });
      await tx.order.update({ where: { id: order.id }, data: { paymentStatus: "FAILED" } });
      await tx.transaction.updateMany({
        where: { orderId: order.id, type: "PAYMENT", status: "PENDING" },
        data: { status: "FAILED" },
      });
    }).catch(() => {});
    return NextResponse.redirect(`${appUrl()}/checkout?payment=failed`, 303);
  }

  if (!merchantTxnId) {
    return NextResponse.redirect(`${appUrl()}/account/orders/${order.id}?payment=invalid`);
  }

  // The callback payment id must match the payment id created for this order.
  if (order.payment.transactionId && order.payment.transactionId !== merchantTxnId) {
    return NextResponse.redirect(`${appUrl()}/account/orders/${order.id}?payment=invalid`);
  }

  try {
    const statusData = await epsCheckStatus(merchantTxnId);
    const status = (statusData?.Status || statusData?.status || "").toString().toLowerCase();
    const trxId = statusData?.MerchantTransactionId || merchantTxnId;
    const amount = Number(statusData?.TotalAmount ?? 0);

    const expected = order.advanceRequired
      ? Number(order.advancePaymentAmount ?? order.shippingCharge)
      : Number(order.total ?? order.subtotal);

    if (status !== "success") {
      throw new Error("payment not completed");
    }
    if (!trxId) throw new Error("missing transaction id");
    if (Math.abs(amount - expected) > 0.01) throw new Error("amount mismatch");

    await prisma.$transaction(async (tx) => {
      const existing = await tx.payment.findFirst({ where: { transactionId: trxId } });
      if (existing && existing.orderId !== order.id) {
        throw new Error("duplicate transaction");
      }

      const updated = await tx.payment.updateMany({
        where: { orderId: order.id, status: "PENDING" },
        data: {
          status: "PAID",
          transactionId: trxId,
          gatewayResponse: statusData as any,
        },
      });
      if (updated.count !== 1) {
        throw new Error("payment state changed");
      }

      await tx.transaction.updateMany({
        where: { orderId: order.id, type: "PAYMENT" },
        data: { status: "COMPLETED", reference: `pay-${order.orderNumber}` },
      });

      await tx.order.update({
        where: { id: order.id },
        data: {
          paymentStatus: "PAID",
          advancePaymentStatus: order.advanceRequired ? "VERIFIED" : order.advancePaymentStatus,
          advanceTransactionRef: order.advanceRequired ? trxId : order.advanceTransactionRef,
        },
      });
    });

    return NextResponse.redirect(`${appUrl()}/account/orders/${order.id}?payment=success`, 303);
  } catch (e) {
    const current = await prisma.payment.findUnique({ where: { orderId: order.id } }).catch(() => null);
    if (current?.status === "PAID") {
      return NextResponse.redirect(`${appUrl()}/account/orders/${order.id}?payment=success`, 303);
    }
    await prisma.payment.update({ where: { orderId: order.id }, data: { status: "FAILED" } }).catch(() => {});
    await prisma.order.update({ where: { id: order.id }, data: { paymentStatus: "FAILED" } }).catch(() => {});
    return NextResponse.redirect(`${appUrl()}/checkout?payment=failed`, 303);
  }
}

export async function POST(request: Request) {
  return GET(request);
}
