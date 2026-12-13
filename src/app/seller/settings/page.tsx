import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { resolveSellerProfile } from "@/lib/seller-context";
import { ShopSettingsForm } from "@/components/seller/shop-settings-form";

export const dynamic = "force-dynamic";

export const metadata = { title: "শপ সেটিংস" };

export default async function SellerSettingsPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const profile = await resolveSellerProfile(session);
  if (!profile || profile.status !== "APPROVED" || !profile.shop) {
    redirect("/access-denied");
  }

  return (
    <div>
            <h1 className="mb-2 text-2xl font-bold">শপ সেটিংস</h1>
      <ShopSettingsForm
        shop={{
          name: profile.shop.name,
          description: profile.shop.description,
          address: profile.shop.address,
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
