import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { resolveSellerProfile } from "@/lib/seller-context";
import { formatDate } from "@/lib/format";
import { InvoiceView, type InvoiceViewData } from "@/components/seller/invoice-view";

export const dynamic = "force-dynamic";

export default async function InvoicePage({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const { orderId } = await params;
  const profile = await resolveSellerProfile(session);
  if (!profile || profile.status !== "APPROVED" || !profile.shop) redirect("/access-denied");

  const order = await prisma.order.findFirst({
    where: { id: orderId, sellerId: profile.id, parentId: { not: null } },
    include: {
      items: true,
      parent: true,
    },
  });
  if (!order) redirect("/seller/orders");

  const data: InvoiceViewData = {
    shopName: profile.shop.name,
    tinNumber: profile.shop.tinNumber,
    shopAddress: profile.shop.address,
    orderNumber: order.orderNumber,
    parentOrderNumber: order.parent?.orderNumber ?? null,
    date: formatDate(order.createdAt),
    customerName: order.parent?.shippingName ?? "Customer",
    customerAddress: order.parent?.shippingAddress ?? null,
    items: order.items.map((i) => ({
      title: i.title,
      quantity: i.quantity,
      price: Number(i.price),
    })),
    subtotal: Number(order.subtotal),
    shipping: Number(order.parent?.shippingCharge ?? 0),
    total: Number(order.parent?.total ?? order.total ?? order.subtotal),
  };

  return <InvoiceView data={data} />;
}
