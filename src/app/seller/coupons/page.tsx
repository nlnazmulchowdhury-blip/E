import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { BarChart3, Clock3, Ticket, TicketCheck, TicketX } from "lucide-react";
import { auth } from "@/auth";
import { resolveSellerProfile } from "@/lib/seller-context";
import { formatBDT, formatDate, dateLocaleFor } from "@/lib/format";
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
export async function generateMetadata() {
  const t = await getTranslations("SellerCoupons");
  return { title: t("title") };
}

function toBdInput(date: Date) {
  return new Date(date.getTime() + 6 * 60 * 60 * 1000).toISOString().slice(0, 16);
}

function defaultCouponDateInputs() {
  const now = Date.now();
  return {
    start: toBdInput(new Date(now)),
    end: toBdInput(new Date(now + 30 * 24 * 60 * 60 * 1000)),
  };
}

function statusVariant(status: SellerCouponStatus) {
  if (status === "ACTIVE") return "default" as const;
  if (status === "EXPIRED") return "destructive" as const;
  if (status === "SCHEDULED") return "secondary" as const;
  return "outline" as const;
}

async function CouponTable({
  coupons,
  emptyText,
  noLimit,
  dateLocale,
}: {
  coupons: SellerCoupon[];
  emptyText: string;
  noLimit: string;
  dateLocale: string;
}) {
  const t = await getTranslations("SellerCoupons");
  return (
    <div className="overflow-x-auto rounded-xl border bg-card">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("couponCode")}</TableHead>
            <TableHead>{t("discount")}</TableHead>
            <TableHead>{t("minOrder")}</TableHead>
            <TableHead>{t("maxDiscount")}</TableHead>
            <TableHead>{t("usage")}</TableHead>
            <TableHead>{t("expiry")}</TableHead>
            <TableHead>{t("status")}</TableHead>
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
                {coupon.endsAt ? formatDate(coupon.endsAt, dateLocale) : noLimit}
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

  const t = await getTranslations("SellerCoupons");
  const dateLocale = dateLocaleFor(await getLocale());

  const profile = await resolveSellerProfile(session);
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

  const { start: defaultStart, end: defaultEnd } = defaultCouponDateInputs();

  const statCards = [
    { label: t("totalCoupons"), value: summary.totalCoupons, icon: Ticket },
    { label: t("activeCoupons"), value: summary.activeCoupons, icon: TicketCheck },
    { label: t("expiredInactive"), value: summary.expiredCoupons, icon: TicketX },
    { label: t("totalUses"), value: summary.totalUses, icon: BarChart3 },
    { label: t("remainingUses"), value: summary.remainingUses, icon: Clock3 },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">{t("heading")}</h1>
      </div>

      <section>
        <div className="mb-3 flex items-center gap-2">
          <Ticket className="size-5 text-primary" />
          <h2 className="font-semibold">{t("createCoupon")}</h2>
        </div>
        <div className="rounded-xl border bg-card p-4 sm:p-5">
          <CouponForm defaultStart={defaultStart} defaultEnd={defaultEnd} />
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-center gap-2">
          <TicketCheck className="size-5 text-primary" />
          <h2 className="font-semibold">{t("listTitle")}</h2>
        </div>

        <div className="space-y-5">
          <div>
            <h3 className="mb-2 text-sm font-medium">{t("activeCoupons")}</h3>
            <CouponTable
              coupons={activeCoupons}
              emptyText={t("emptyActive")}
              noLimit={t("noLimit")}
              dateLocale={dateLocale}
            />
          </div>

          <div>
            <h3 className="mb-2 text-sm font-medium">{t("expiredCoupons")}</h3>
            <CouponTable
              coupons={expiredCoupons}
              emptyText={t("emptyExpired")}
              noLimit={t("noLimit")}
              dateLocale={dateLocale}
            />
          </div>
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-center gap-2">
          <BarChart3 className="size-5 text-primary" />
          <h2 className="font-semibold">{t("usageStats")}</h2>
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
                <TableHead>{t("couponCol")}</TableHead>
                <TableHead>{t("used")}</TableHead>
                <TableHead>{t("limit")}</TableHead>
                <TableHead>{t("remaining")}</TableHead>
                <TableHead>{t("usage")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {coupons.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="py-8 text-center text-muted-foreground">
                    {t("emptyStats")}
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
