import { redirect } from "next/navigation";
import { BarChart3, Clock3, Ticket, TicketCheck, TicketX } from "lucide-react";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { formatBDT, formatDate } from "@/lib/format";
import {
  COUPON_STATUS_LABELS,
  couponDiscountLabel,
  type SellerCoupon,
  type SellerCouponStatus,
} from "@/lib/coupons";
import { couponUsageSummary, getSellerCoupons } from "@/lib/seller-coupons";
import { CouponForm } from "@/components/seller/coupon-form";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const dynamic = "force-dynamic";
export const metadata = { title: "Coupons & Discounts" };

function toBdInput(date: Date) {
  return new Date(date.getTime() + 6 * 60 * 60 * 1000).toISOString().slice(0, 16);
}

function statusVariant(status: SellerCouponStatus) {
  if (status === "ACTIVE") return "default" as const;
  if (status === "EXPIRED") return "destructive" as const;
  if (status === "SCHEDULED") return "secondary" as const;
  return "outline" as const;
}

function CouponTable({
  coupons,
  emptyText,
}: {
  coupons: SellerCoupon[];
  emptyText: string;
}) {
  return (
    <div className="overflow-x-auto rounded-xl border bg-card">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Coupon Code</TableHead>
            <TableHead>Discount</TableHead>
            <TableHead>Min Order</TableHead>
            <TableHead>Max Discount</TableHead>
            <TableHead>Usage</TableHead>
            <TableHead>Expiry</TableHead>
            <TableHead>Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {coupons.length === 0 && (
            <TableRow>
              <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                {emptyText}
              </TableCell>
            </TableRow>
          )}
          {coupons.map((coupon) => (
            <TableRow key={coupon.id}>
              <TableCell className="font-mono font-semibold">{coupon.code}</TableCell>
              <TableCell>{couponDiscountLabel(coupon.type, coupon.value)}</TableCell>
              <TableCell>
                {coupon.minOrderAmount != null ? formatBDT(coupon.minOrderAmount) : "—"}
              </TableCell>
              <TableCell>
                {coupon.maxDiscount != null ? formatBDT(coupon.maxDiscount) : "—"}
              </TableCell>
              <TableCell>
                {coupon.usedCount}
                {coupon.usageLimit != null ? ` / ${coupon.usageLimit}` : " / ∞"}
              </TableCell>
              <TableCell className="text-xs text-muted-foreground">
                {coupon.endsAt ? formatDate(coupon.endsAt) : "সীমাহীন"}
              </TableCell>
              <TableCell>
                <Badge variant={statusVariant(coupon.status)}>
                  {COUPON_STATUS_LABELS[coupon.status]}
                </Badge>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

export default async function SellerCouponsPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const profile = await prisma.sellerProfile.findUnique({
    where: { userId: session.user.id },
    include: { shop: true },
  });
  if (!profile || profile.status !== "APPROVED" || !profile.shop) {
    redirect("/access-denied");
  }

  const coupons = await getSellerCoupons(profile.id);
  const summary = couponUsageSummary(coupons);
  const activeCoupons = coupons.filter(
    (coupon) => coupon.status === "ACTIVE" || coupon.status === "SCHEDULED"
  );
  const expiredCoupons = coupons.filter(
    (coupon) => coupon.status === "EXPIRED" || coupon.status === "INACTIVE"
  );

  const now = Date.now();
  const defaultStart = toBdInput(new Date(now));
  const defaultEnd = toBdInput(new Date(now + 30 * 24 * 60 * 60 * 1000));

  const statCards = [
    { label: "Total Coupons", value: summary.totalCoupons, icon: Ticket },
    { label: "Active Coupons", value: summary.activeCoupons, icon: TicketCheck },
    { label: "Expired / Inactive", value: summary.expiredCoupons, icon: TicketX },
    { label: "Total Uses", value: summary.totalUses, icon: BarChart3 },
    { label: "Remaining Uses", value: summary.remainingUses, icon: Clock3 },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">Coupons &amp; Discounts</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          ডিসকাউন্ট কুপন তৈরি করুন এবং ব্যবহারের হিসাব দেখুন।
        </p>
      </div>

      <section>
        <div className="mb-3 flex items-center gap-2">
          <Ticket className="size-5 text-primary" />
          <h2 className="font-semibold">Create Coupon</h2>
        </div>
        <div className="rounded-xl border bg-card p-4 sm:p-5">
          <CouponForm defaultStart={defaultStart} defaultEnd={defaultEnd} />
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-center gap-2">
          <TicketCheck className="size-5 text-primary" />
          <h2 className="font-semibold">Active / Expired Coupons</h2>
        </div>

        <div className="space-y-5">
          <div>
            <h3 className="mb-2 text-sm font-medium">Active Coupons</h3>
            <CouponTable coupons={activeCoupons} emptyText="কোনো সক্রিয় কুপন নেই" />
          </div>

          <div>
            <h3 className="mb-2 text-sm font-medium">Expired Coupons</h3>
            <CouponTable coupons={expiredCoupons} emptyText="কোনো মেয়াদোত্তীর্ণ কুপন নেই" />
          </div>
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-center gap-2">
          <BarChart3 className="size-5 text-primary" />
          <h2 className="font-semibold">Coupon Usage Statistics</h2>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {statCards.map((card) => (
            <div key={card.label} className="rounded-xl border bg-card p-4">
              <div className="flex items-center gap-2 text-muted-foreground">
                <card.icon className="size-4" />
                <span className="text-xs font-medium">{card.label}</span>
              </div>
              <p className="mt-2 text-2xl font-bold">{card.value}</p>
            </div>
          ))}
        </div>

        <div className="mt-4 overflow-x-auto rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Coupon</TableHead>
                <TableHead>Used</TableHead>
                <TableHead>Limit</TableHead>
                <TableHead>Remaining</TableHead>
                <TableHead>Usage</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {coupons.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="py-8 text-center text-muted-foreground">
                    ব্যবহারের পরিসংখ্যানের জন্য আগে একটি কুপন তৈরি করুন
                  </TableCell>
                </TableRow>
              )}
              {coupons.map((coupon) => {
                const remaining =
                  coupon.usageLimit != null
                    ? Math.max(0, coupon.usageLimit - coupon.usedCount)
                    : null;
                const percent =
                  coupon.usageLimit != null && coupon.usageLimit > 0
                    ? Math.min(100, (coupon.usedCount / coupon.usageLimit) * 100)
                    : 0;

                return (
                  <TableRow key={coupon.id}>
                    <TableCell className="font-mono font-semibold">{coupon.code}</TableCell>
                    <TableCell>{coupon.usedCount}</TableCell>
                    <TableCell>{coupon.usageLimit ?? "∞"}</TableCell>
                    <TableCell>{remaining ?? "∞"}</TableCell>
                    <TableCell>
                      <div className="flex min-w-40 items-center gap-2">
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full rounded-full bg-primary"
                            style={{ width: `${percent}%` }}
                          />
                        </div>
                        <span className="w-10 text-right text-xs text-muted-foreground">
                          {coupon.usageLimit != null ? `${Math.round(percent)}%` : "∞"}
                        </span>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </section>
    </div>
  );
}
