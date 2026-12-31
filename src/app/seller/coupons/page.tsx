import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { auth } from "@/auth";
import { resolveSellerProfile } from "@/lib/seller-context";
import { dateLocaleFor } from "@/lib/format";
import { SellerCouponsBoard } from "@/components/seller/seller-coupons-board";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getTranslations("SellerCoupons");
  return { title: t("title") };
}

export default async function SellerCouponsPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const dateLocale = dateLocaleFor(await getLocale());

  const profile = await resolveSellerProfile(session);
  if (!profile || profile.status !== "APPROVED" || !profile.shop) {
    redirect("/access-denied");
  }

  return (
    <SellerCouponsBoard
      dateLocale={dateLocale}
    />
  );
}
