import Link from "next/link";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { formatBDT } from "@/lib/format";
import { ORDER_STATUS_LABELS, TRANSITION_LABELS, sellerNextStatuses } from "@/lib/order-status";
import { updateOrderStatusAction } from "@/lib/actions/orders";
import { packOrderForPickup } from "@/lib/actions/seller-shipping";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export const metadata = { title: "আমার অর্ডার" };

const STATUS_BADGES: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  PENDING: "secondary",
  CONFIRMED: "default",
  PROCESSING: "default",
  PACKED: "default",
  SHIPPED: "default",
  DELIVERED: "outline",
  CANCELLED: "destructive",
  RETURNED: "destructive",
  REFUNDED: "destructive",
};

// অর্ডার গ্রুপ — চলমান, ডেলিভারি সম্পন্ন ও বাতিল আলাদা দেখানো হয়
const ORDER_GROUPS = [
  {
    key: "active",
    label: "চলমান",
    statuses: ["PENDING", "CONFIRMED", "PROCESSING", "PACKED", "SHIPPED"],
  },
  { key: "delivered", label: "ডেলিভারি সম্পন্ন", statuses: ["DELIVERED"] },
  { key: "cancelled", label: "বাতিল", statuses: ["CANCELLED", "RETURNED", "REFUNDED"] },
] as const;

type GroupKey = "all" | (typeof ORDER_GROUPS)[number]["key"];

export default async function SellerOrdersPage({
  searchParams,
}: {
  searchParams?: Promise<{ group?: string }>;
}) {
  const { group: groupParam } = (await searchParams) ?? {};
  const session = await auth();
  if (!session?.user) redirect("/login");

  const profile = await prisma.sellerProfile.findUnique({ where: { userId: session.user.id } });
  if (!profile || profile.status !== "APPROVED") redirect("/access-denied");

  const orders = await prisma.order.findMany({
    where: { sellerId: profile.id },
    include: { items: true },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  const activeGroup: GroupKey =
    groupParam === "all" || ORDER_GROUPS.some((group) => group.key === groupParam)
      ? ((groupParam ?? "active") as GroupKey)
      : "active";

  const groupStatuses = ORDER_GROUPS.find((group) => group.key === activeGroup)?.statuses;
  const visibleOrders = groupStatuses
    ? orders.filter((order) => (groupStatuses as readonly string[]).includes(order.status))
    : orders;

  const filters = [
    { key: "all" as GroupKey, label: "সব", count: orders.length },
    ...ORDER_GROUPS.map((group) => ({
      key: group.key as GroupKey,
      label: group.label,
      count: orders.filter((order) => (group.statuses as readonly string[]).includes(order.status))
        .length,
    })),
  ];

  return (
    <div>
      <h1 className="mb-4 text-2xl font-bold">আমার অর্ডার</h1>

      <div className="mb-4 flex flex-wrap gap-2">
        {filters.map((filter) => {
          const isActive = filter.key === activeGroup;
          const href =
            filter.key === "active" ? "/seller/orders" : `/seller/orders?group=${filter.key}`;
          return (
            <Link
              key={filter.key}
              href={href}
              className={
                isActive
                  ? "inline-flex items-center gap-2 rounded-lg border border-primary bg-primary px-3.5 py-2 text-sm font-semibold text-primary-foreground shadow-sm transition-colors"
                  : "inline-flex items-center gap-2 rounded-lg border border-border bg-background px-3.5 py-2 text-sm font-medium text-foreground/80 transition-colors hover:border-primary/40 hover:bg-muted"
              }
            >
              <span>{filter.label}</span>
              <span
                className={
                  isActive
                    ? "min-w-5 rounded-md bg-primary-foreground/20 px-1.5 py-0.5 text-center text-[11px] font-semibold leading-4"
                    : "min-w-5 rounded-md bg-muted px-1.5 py-0.5 text-center text-[11px] font-semibold leading-4 text-muted-foreground"
                }
              >
                {filter.count}
              </span>
            </Link>
          );
        })}
      </div>

      {orders.length === 0 ? (
        <p className="rounded-xl border bg-card p-10 text-center text-muted-foreground">
          এখনো কোনো অর্ডার আসেনি
        </p>
      ) : visibleOrders.length === 0 ? (
        <p className="rounded-xl border bg-card p-10 text-center text-muted-foreground">
          এই তালিকায় কোনো অর্ডার নেই
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border bg-card">
          <table className="w-full text-sm">
            <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">অর্ডার নম্বর</th>
                <th className="px-4 py-3 font-medium">তারিখ</th>
                <th className="px-4 py-3 font-medium">আইটেম</th>
                <th className="px-4 py-3 font-medium">মোট</th>
                <th className="px-4 py-3 font-medium">স্ট্যাটাস</th>
                <th className="px-4 py-3 text-right font-medium">অ্যাকশন</th>
              </tr>
            </thead>
            <tbody>
              {visibleOrders.map((o) => {
                // সেলার শুধু কনফার্ম/প্রসেসিং/প্যাক/বাতিল করতে পারে — ডেলিভারি কুরিয়ার করে
                const nextStatuses = sellerNextStatuses(o.status);
                return (
                  <tr key={o.id} className="border-b last:border-0">
                    <td className="px-4 py-3 font-medium">{o.orderNumber}</td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {new Intl.DateTimeFormat("bn-BD", { dateStyle: "medium" }).format(o.createdAt)}
                    </td>
                    <td className="px-4 py-3">
                      {o.items.reduce((n, i) => n + i.quantity, 0)}টি
                    </td>
                    <td className="px-4 py-3 font-semibold">{formatBDT(o.total ?? o.subtotal)}</td>
                    <td className="px-4 py-3">
                      <Badge variant={STATUS_BADGES[o.status] ?? "secondary"}>
                        {ORDER_STATUS_LABELS[o.status as keyof typeof ORDER_STATUS_LABELS] ?? o.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        {nextStatuses.map((status) => (
                          <form
                            key={status}
                            action={
                              status === "PACKED"
                                ? packOrderForPickup.bind(null, o.id)
                                : updateOrderStatusAction.bind(null, o.id, status)
                            }
                          >
                            <Button
                              type="submit"
                              size="sm"
                              variant={
                                status === "CANCELLED" || status === "RETURNED"
                                  ? "destructive"
                                  : status === "CONFIRMED" || status === "DELIVERED"
                                    ? "default"
                                    : "outline"
                              }
                            >
                              {TRANSITION_LABELS[status] ?? status}
                            </Button>
                          </form>
                        ))}
                        <Button asChild variant="ghost" size="sm">
                          <Link href={`/seller/orders/${o.id}`}>ডিটেইল</Link>
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
