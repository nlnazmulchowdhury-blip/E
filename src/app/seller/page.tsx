import Link from "next/link";
import { Package, PackageCheck, Clock, ShoppingBag, Wallet } from "lucide-react";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { prisma } from "@/lib/prisma";
import { resolveSellerProfile } from "@/lib/seller-context";
import { formatBDT } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const t = await getTranslations("SellerDashboard");
  return { title: t("title") };
}

export default async function SellerDashboardPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const t = await getTranslations("SellerDashboard");
  const tStatus = await getTranslations("OrderStatus");
  const locale = await getLocale();
  const dateLocale = locale === "en" ? "en-GB" : "bn-BD";

  const profile = await resolveSellerProfile(session);
  if (!profile || profile.status !== "APPROVED" || !profile.shop) {
    redirect("/access-denied");
  }

  const [productCount, pendingProducts, orderCount, deliveredRevenue, recentOrders] =
    await Promise.all([
      prisma.product.count({ where: { sellerId: profile.id, deletedAt: null } }),
      prisma.product.count({
        where: { sellerId: profile.id, deletedAt: null, status: "PENDING" },
      }),
      prisma.order.count({ where: { sellerId: profile.id } }),
      prisma.order.aggregate({
        _sum: { subtotal: true },
        where: { sellerId: profile.id, status: "DELIVERED" },
      }),
      prisma.order.findMany({
        where: { sellerId: profile.id },
        include: { items: true },
        orderBy: { createdAt: "desc" },
        take: 5,
      }),
    ]);

  const stats = [
    { label: t("totalProducts"), value: String(productCount), icon: Package },
    { label: t("pendingApproval"), value: String(pendingProducts), icon: Clock },
    { label: t("totalOrders"), value: String(orderCount), icon: ShoppingBag },
    {
      label: t("deliveredSales"),
      value: formatBDT(deliveredRevenue._sum.subtotal ?? 0),
      icon: Wallet,
    },
  ];

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{profile.shop.name}</h1>
        </div>
        <Button asChild>
          <Link href="/seller/products/new">
            <Package className="size-4" />
            {t("newProduct")}
          </Link>
        </Button>
      </div>

      <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="rounded-xl border bg-card p-4">
            <div className="flex items-center gap-2 text-muted-foreground">
              <s.icon className="size-4" />
              <span className="text-xs font-medium">{s.label}</span>
            </div>
            <p className="mt-2 text-2xl font-bold">{s.value}</p>
          </div>
        ))}
      </div>

      <div className="mb-6 flex items-center justify-between">
        <h2 className="font-semibold">{t("recentOrders")}</h2>
        <Button asChild variant="ghost" size="sm">
          <Link href="/seller/shipping">{t("seeAll")}</Link>
        </Button>
      </div>

      {recentOrders.length === 0 ? (
        <p className="rounded-xl border bg-card p-6 text-center text-sm text-muted-foreground">
          {t("noOrders")}
        </p>
      ) : (
        <div className="space-y-3">
          {recentOrders.map((o) => (
            <Link
              key={o.id}
              href={`/seller/shipping?orderId=${o.id}`}
              className="flex flex-wrap items-center gap-4 rounded-xl border bg-card p-4 transition-colors hover:bg-primary/5"
            >
              <div className="min-w-0 flex-1">
                <p className="font-medium">{o.orderNumber}</p>
                <p className="text-xs text-muted-foreground">
                  {new Intl.DateTimeFormat(dateLocale, { dateStyle: "medium" }).format(o.createdAt)} •{" "}
                  {t("itemsCount", { count: o.items.reduce((n, i) => n + i.quantity, 0) })}
                </p>
              </div>
              <Badge variant={o.status === "CANCELLED" ? "destructive" : "secondary"}>
                {tStatus.has(o.status) ? tStatus(o.status) : o.status}
              </Badge>
              <span className="font-semibold">{formatBDT(o.total ?? o.subtotal)}</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
