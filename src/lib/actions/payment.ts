"use server";

import { redirect, RedirectType } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { bkashCreatePayment, isBkashConfigured } from "@/lib/payments/bkash";
import { epsCreatePayment, isEpsConfigured } from "@/lib/payments/eps";

function appUrl() {
  return (process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");
}

export async function initiateBkashPayment(orderId: string) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const order = await prisma.order.findFirst({
    where: { id: orderId, userId: session.user.id, parentId: null },
    include: { payment: true },
  });
  if (!order || !order.payment) redirect("/account/orders");

  if (order.payment.status === "PAID") {
    redirect(`/account/orders/${order.id}?payment=already`);
  }

  if (!isBkashConfigured()) {
    redirect(`/account/orders/${order.id}?payment=not-configured`);
  }

  const amount = order.advanceRequired
    ? Number(order.advancePaymentAmount ?? order.shippingCharge)
    : Number(order.total ?? order.subtotal);

  const callbackUrl = `${appUrl()}/api/payments/bkash/callback?orderId=${order.id}`;

  let bkashRedirect: string | null = null;
  try {
    const { paymentId, bkashURL } = await bkashCreatePayment({
      amount,
      orderId: order.id,
      orderNumber: order.orderNumber,
      callbackUrl,
      payerReference: session.user.id,
    });

    await prisma.payment.update({
      where: { orderId: order.id },
      data: {
        transactionId: paymentId,
        gatewayResponse: { paymentId, bkashURL, initiatedAt: new Date().toISOString() } as any,
      },
    });

    bkashRedirect = bkashURL;
  } catch {
    redirect(`/account/orders/${order.id}?payment=init-failed`);
    return;
  }
  if (bkashRedirect) redirect(bkashRedirect, RedirectType.replace);
}

export async function initiateEpsPayment(orderId: string) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const order = await prisma.order.findFirst({
    where: { id: orderId, userId: session.user.id, parentId: null },
    include: { payment: true },
  });
  if (!order || !order.payment) redirect("/account/orders");

  if (order.payment.status === "PAID") {
    redirect(`/account/orders/${order.id}?payment=already`);
  }

  if (!(await isEpsConfigured())) {
    redirect(`/account/orders/${order.id}?payment=not-configured`);
  }

  const amount = order.advanceRequired
    ? Number(order.advancePaymentAmount ?? order.shippingCharge)
    : Number(order.total ?? order.subtotal);

  const callbackUrl = `${appUrl()}/api/payments/eps/callback?orderId=${order.id}`;

  let epsRedirect: string | null = null;
  try {
    const { redirectURL, merchantTransactionId } = await epsCreatePayment({
      amount,
      orderId: order.id,
      orderNumber: order.orderNumber,
      callbackUrl,
      customerName: order.shippingName ?? undefined,
      customerPhone: order.shippingPhone ?? undefined,
      customerAddress: order.shippingAddress ?? undefined,
    });

    await prisma.payment.update({
      where: { orderId: order.id },
      data: {
        transactionId: merchantTransactionId,
        gatewayResponse: { merchantTransactionId, redirectURL, initiatedAt: new Date().toISOString() } as any,
      },
    });

    epsRedirect = redirectURL;
  } catch {
    redirect(`/account/orders/${order.id}?payment=init-failed`);
    return;
  }
  if (epsRedirect) redirect(epsRedirect, RedirectType.replace);
}