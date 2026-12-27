import Link from "next/link";
import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { RotateCcw } from "lucide-react";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { resolveSellerProfile } from "@/lib/seller-context";
import { dateLocaleFor, formatBDT, formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function SellerReturnsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const profile = await resolveSellerProfile(session);
  if (!profile || profile.status !== "APPROVED" || !profile.shop) {
    redirect("/access-denied");
  }

  const sp = await searchParams;
  const tab = sp.tab === "approved" ? "approved" : sp.tab === "disputed" ? "disputed" : "new";
  const statusWhere =
    tab === "new"
      ? { status: "REQUESTED" }
      : tab === "approved"
        ? { status: { in: ["APPROVED", "REFUNDED"] } }
        : { status: "REJECTED", appealed: true };

  const dateLocale = dateLocaleFor(await getLocale());

  const requests = await prisma.returnRequest.findMany({
    where: { order: { sellerId: profile.id }, ...statusWhere },
    include: {
      order: { select: { id: true, orderNumber: true, status: true } },
      orderItem: { select: { title: true, price: true, quantity: true, variantName: true } },
      user: { select: { name: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  const tabs = [
    { key: "new", label: "New Request" },
    { key: "approved", label: "Approved" },
    { key: "disputed", label: "Disputed" },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Returns</h1>
        <p className="mt-1 text-sm text-muted-foreground">Customer return requests</p>
      </div>

      <div className="flex gap-2">
        {tabs.map((t) => (
          <Link
            key={t.key}
            href={`/seller/returns?tab=${t.key}`}
            className={cn(
              "rounded-full px-4 py-1.5 text-sm font-medium border",
              tab === t.key ? "bg-primary text-primary-foreground" : "bg-card"
            )}
          >
            {t.label}
          </Link>
        ))}
      </div>

      {requests.length === 0 ? (
        <p className="rounded-xl border bg-card px-4 py-10 text-center text-sm text-muted-foreground">
          <RotateCcw className="mx-auto mb-2 size-8 opacity-40" />
          No requests
        </p>
      ) : (
        <div className="space-y-3">
          {requests.map((r) => {
            const itemTotal = Number(r.orderItem.price) * r.orderItem.quantity;
            return (
              <div key={r.id} className="rounded-2xl border bg-card p-4 shadow-sm">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="font-medium">
                      {r.orderItem.title}
                      {r.orderItem.variantName ? ` (${r.orderItem.variantName})` : ""} ×
                      {r.orderItem.quantity}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Order: {r.order.orderNumber} · {r.user?.name ?? "—"} ·{" "}
                      {formatDate(r.createdAt, dateLocale)}
                    </p>
                    <p className="text-sm">Reason: {r.reason}</p>
                    <p className="text-sm font-semibold">{formatBDT(itemTotal)}</p>
                  </div>
                  <Link
                    href={`/seller/returns/${r.id}`}
                    className="rounded-md border px-3 py-1.5 text-sm hover:bg-muted"
                  >
                    Details
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
