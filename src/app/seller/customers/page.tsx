import { getTranslations } from "next-intl/server";
import { ComingSoon } from "@/components/seller/coming-soon";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getTranslations("SellerCustomers");
  return { title: t("title") };
}

export default async function SellerCustomersPage() {
  const t = await getTranslations("SellerCustomers");
  return <ComingSoon title={t("title")} />;
}
