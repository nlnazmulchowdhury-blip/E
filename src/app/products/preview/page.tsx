import type { Metadata } from "next";
import { auth } from "@/auth";
import { resolveSellerProfile } from "@/lib/seller-context";
import { getSiteSetting, SITE_SETTING_KEYS } from "@/lib/site-settings";
import { whatsappLink } from "@/lib/phone";
import { PreviewView } from "./preview-view";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "প্রোডাক্ট প্রিভিউ",
};

export default async function ProductPreviewPage() {
  const session = await auth();
  const profile = await resolveSellerProfile(session);
  const phone = await getSiteSetting<string>(SITE_SETTING_KEYS.orderPhone);

  const shop = profile?.shop
    ? {
        name: profile.shop.name,
        slug: profile.shop.slug,
        username: profile.shop.username ?? null,
      }
    : null;
  const whatsappUrl =
    (phone &&
      whatsappLink(phone, "আসসালামু আলাইকুম, আমি এই প্রোডাক্টটি নিয়ে কথা বলতে চাই")) ||
    null;

  return <PreviewView shop={shop} whatsappUrl={whatsappUrl} />;
}
