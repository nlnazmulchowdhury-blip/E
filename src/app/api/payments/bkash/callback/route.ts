import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { bkashExecutePayment } from "@/lib/payments/bkash";

function appUrl() {
  return (process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const orderId = searchParams.get("orderId") || "";
  const paymentId = searchParams.get("paymentID") || searchParams.get("paymentId") || "";
  const status = searchParams.get("status") || "";

  if (!orderId || !paymentId) {
    return NextResponse.redirect(`${appUrl()}/account/orders?payment=invalid`);
  }

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { payment: true },
  });
  if (!order || !order.payment) {
    return NextResponse.redirect(`${appUrl()}/account/orders?payment=not-found`);
  }

  // Idempotency: already paid
  if (order.payment.status === "PAID") {
    return NextResponse.redirect(`${appUrl()}/account/orders/${order.id}?payment=success`);
  }

  // The callback payment id must match the payment id created for this order.
  if (order.payment.transactionId && order.payment.transactionId !== paymentId) {
    return NextResponse.redirect(`${appUrl()}/account/orders/${order.id}?payment=invalid`);
  }

  if (status && status.toLowerCase() !== "success") {
    await prisma.payment.update({
      where: { orderId: order.id },
      data: { status: "FAILED" },
    });
    await prisma.order.update({
      where: { id: order.id },
      data: { paymentStatus: "FAILED" },
    });
    return NextResponse.redirect(`${appUrl()}/account/orders/${order.id}?payment=failed`);
  }

  try {
    const exec = await bkashExecutePayment(paymentId);
    const trxId = exec?.trxId;
    const execStatus = (exec?.transactionStatus || "").toLowerCase();
    const amount = Number(exec?.amount ?? 0);

    const expected = order.advanceRequired
      ? Number(order.advancePaymentAmount ?? order.shippingCharge)
      : Number(order.total ?? order.subtotal);

    if (execStatus !== "completed" && execStatus !== "authorized") {
      throw new Error("payment not completed");
    }
    if (!trxId) throw new Error("missing trxId");
    if (Math.abs(amount - expected) > 0.01) throw new Error("amount mismatch");

    // Idempotency on transactionId unique
    await prisma.$transaction(async (tx) => {
      // if trxId already used by another order, reject
      const existing = await tx.payment.findFirst({ where: { transactionId: trxId } });
      if (existing && existing.orderId !== order.id) {
        throw new Error("duplicate transaction");
      }

      // Conditional update prevents two concurrent callbacks from both marking PAID.
      const updated = await tx.payment.updateMany({
        where: { orderId: order.id, status: "PENDING" },
        data: {
          status: "PAID",
          transactionId: trxId,
          gatewayResponse: exec as any,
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

    return NextResponse.redirect(`${appUrl()}/account/orders/${order.id}?payment=success`);
  } catch (e) {
    const current = await prisma.payment.findUnique({ where: { orderId: order.id } }).catch(() => null);
    if (current?.status === "PAID") {
      return NextResponse.redirect(`${appUrl()}/account/orders/${order.id}?payment=success`);
    }
    await prisma.payment.update({
      where: { orderId: order.id },
      data: { status: "FAILED" },
    }).catch(() => {});
    await prisma.order.update({
      where: { id: order.id },
      data: { paymentStatus: "FAILED" },
    }).catch(() => {});
    return NextResponse.redirect(`${appUrl()}/account/orders/${order.id}?payment=failed`);
  }
}