import Link from "next/link";
import { redirect, notFound } from "next/navigation";
import { getLocale } from "next-intl/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { resolveSellerProfile } from "@/lib/seller-context";
import { dateLocaleFor, formatBDT, formatDate } from "@/lib/format";
import { approveSellerReturn, rejectSellerReturn } from "@/lib/actions/seller-returns";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

export const dynamic = "force-dynamic";

export default async function SellerReturnDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const profile = await resolveSellerProfile(session);
  if (!profile || profile.status !== "APPROVED" || !profile.shop) redirect("/access-denied");

  const { id } = await params;
  const req = await prisma.returnRequest.findUnique({
    where: { id },
    include: {
      order: { select: { id: true, orderNumber: true, sellerId: true } },
      orderItem: { select: { title: true, price: true, quantity: true, variantName: true } },
      user: { select: { name: true } },
    },
  });
  if (!req || req.order.sellerId !== profile.id) notFound();

  const dateLocale = dateLocaleFor(await getLocale());
  const itemTotal = Number(req.orderItem.price) * req.orderItem.quantity;

  return (
    <div className="max-w-2xl space-y-4">
      <Link href="/seller/returns" className="text-sm text-primary hover:underline">← Back</Link>
      <h1 className="text-2xl font-bold">Return Details</h1>
      <div className="rounded-xl border bg-card p-4 space-y-2 text-sm">
        <p><span className="text-muted-foreground">Product:</span> {req.orderItem.title} ×{req.orderItem.quantity}</p>
        <p><span className="text-muted-foreground">Order:</span> {req.order.orderNumber}</p>
        <p><span className="text-muted-foreground">Customer:</span> {req.user?.name ?? "—"}</p>
        <p><span className="text-muted-foreground">Reason:</span> {req.reason}</p>
        {req.details && <p><span className="text-muted-foreground">Details:</span> {req.details}</p>}
        <p><span className="text-muted-foreground">Customer wants:</span> {req.requestType === "REPLACEMENT" ? "Replacement" : "Refund"}</p>
        <p><span className="text-muted-foreground">Amount:</span> {formatBDT(itemTotal)}</p>
        <p><span className="text-muted-foreground">Status:</span> {req.status}</p>
        {req.appealed && (
          <p>
            <span className="text-muted-foreground">Customer appealed:</span> হ্যাঁ
            {req.appealNote ? ` — ${req.appealNote}` : ""}
          </p>
        )}
        {req.adminDecision && (
          <p>
            <span className="text-muted-foreground">Admin decision:</span>{" "}
            {req.adminDecision === "CUSTOMER"
              ? "Customer (সম্পূর্ণ রিফান্ড)"
              : req.adminDecision === "50_50"
                ? "50-50 (অর্ধেক রিফান্ড)"
                : "Seller (আপিল বাতিল)"}
            {req.refundAmount ? ` — ${formatBDT(Number(req.refundAmount))}` : ""}
          </p>
        )}
        {req.adminNote && (
          <p>
            <span className="text-muted-foreground">Note:</span> {req.adminNote}
          </p>
        )}
        <p><span className="text-muted-foreground">Date:</span> {formatDate(req.createdAt, dateLocale)}</p>
        {req.images.length > 0 && (
          <div>
            <p className="text-muted-foreground">Images:</p>
            <div className="flex gap-2 flex-wrap mt-1">
              {req.images.map((u, i) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={i} src={u} alt="" className="size-20 rounded border object-cover" />
              ))}
            </div>
          </div>
        )}
      </div>

      {req.status === "REQUESTED" && (
        <div className="space-y-3">
          <form action={async () => { "use server"; await approveSellerReturn(req.id); }}>
            <Button type="submit">Approve</Button>
          </form>
          <form action={async (fd: FormData) => { "use server"; const reason = String(fd.get("reason") ?? ""); await rejectSellerReturn(req.id, reason); }}>
            <Textarea name="reason" placeholder="Rejection reason" required />
            <Button type="submit" variant="destructive" className="mt-2">Reject</Button>
          </form>
        </div>
      )}
    </div>
  );
}
