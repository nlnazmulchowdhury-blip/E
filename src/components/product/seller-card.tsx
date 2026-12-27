import { headers } from "next/headers";
import { getSiteSetting, SITE_SETTING_KEYS } from "@/lib/site-settings";
import { whatsappLink } from "@/lib/phone";
import { SellerCardView } from "@/components/product/seller-card-view";

export async function SellerCard({
  shop,
  title,
  slug,
}: {
  shop: { name: string; slug: string; username?: string | null } | null;
  title: string;
  slug: string;
}) {
  if (!shop) return null;

  const phone = await getSiteSetting<string>(SITE_SETTING_KEYS.orderPhone);

  const headersList = await headers();
  const host = headersList.get("x-forwarded-host") ?? headersList.get("host");
  const url = host ? `https://${host}/products/${slug}` : null;
  const message = url
    ? `আসসালামু আলাইকুম, আমি "${title}" প্রোডাক্টটি নিয়ে কথা বলতে চাই:\n${url}`
    : `আসসালামু আলাইকুম, আমি "${title}" প্রোডাক্টটি নিয়ে কথা বলতে চাই`;
  const wa = phone ? whatsappLink(phone, message) : null;

  return <SellerCardView shop={shop} whatsappUrl={wa} />;
}
