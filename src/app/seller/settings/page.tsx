import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { resolveSellerProfile } from "@/lib/seller-context";
import { ShopSettingsForm } from "@/components/seller/shop-settings-form";
import { ensureShopUsername } from "@/lib/shop-username";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const t = await getTranslations("SellerSettings");
  return { title: t("title") };
}

export default async function SellerSettingsPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const t = await getTranslations("SellerSettings");

  const profile = await resolveSellerProfile(session);
  if (!profile || profile.status !== "APPROVED" || !profile.shop) {
    redirect("/access-denied");
  }

  // ইউজারনেম বাধ্যতামূলক — পুরোনো শপে না থাকলে র‍্যান্ডম ইউজারনেম বানিয়ে সেভ করি
  const username = await ensureShopUsername(profile.shop);

  return (
    <div>
      <h1 className="mb-2 text-2xl font-bold">{t("title")}</h1>
      <ShopSettingsForm
        shop={{
          name: profile.shop.name,
          username,
          description: profile.shop.description,
          address: profile.shop.address,
          tinNumber: profile.shop.tinNumber,
          logoUrl: profile.shop.logoUrl,
          bannerUrl: profile.shop.bannerUrl,
          bkashNumber: profile.bkashNumber,
          bankName: profile.bankName,
          bankAccountName: profile.bankAccountName,
          bankAccountNo: profile.bankAccountNo,
        }}
      />
    </div>
  );
}
