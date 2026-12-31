import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { auth } from "@/auth";
import { resolveSellerProfile } from "@/lib/seller-context";
import { prisma } from "@/lib/prisma";
import { dateLocaleFor } from "@/lib/format";
import { isPromoTool, type PromoTool } from "@/lib/coupons";
import { CouponForm } from "@/components/seller/coupon-form";
import Link from "next/link";

export const dynamic = "force-dynamic";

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

export default async function NewCouponPage({
  searchParams,
}: {
  searchParams: Promise<{ tool?: string }>;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const profile = await resolveSellerProfile(session);
  if (!profile || profile.status !== "APPROVED" || !profile.shop) {
    redirect("/access-denied");
  }

  const { tool: toolParam } = await searchParams;
  const tool: PromoTool = toolParam && isPromoTool(toolParam) ? toolParam : "REGULAR_VOUCHER";

  const [products] = await Promise.all([
    prisma.product.findMany({
      where: { sellerId: profile.id, deletedAt: null },
      select: { id: true, title: true },
      orderBy: { createdAt: "desc" },
      take: 200,
    }),
  ]);

  const { start: defaultStart, end: defaultEnd } = defaultCouponDateInputs();
  const t = await getTranslations("SellerCoupons");

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">{t("createPromotion")}</h1>
        <Link
          href="/seller/coupons"
          scroll={false}
          className="text-sm text-muted-foreground hover:text-foreground"
        >
          ← {t("heading")}
        </Link>
      </div>
      <div className="rounded-xl border bg-card p-4 sm:p-5">
        <CouponForm
          tool={tool}
          defaultStart={defaultStart}
          defaultEnd={defaultEnd}
          products={products}
        />
      </div>
    </div>
  );
}
