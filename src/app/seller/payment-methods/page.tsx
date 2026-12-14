import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { resolveSellerProfile } from "@/lib/seller-context";
import { PaymentMethodsForm } from "@/components/seller/payment-methods-form";
import { readVerifiedHistory, readVerifiedNumbers } from "@/lib/payment-otp";
import { getSiteSettings, SITE_SETTING_KEYS } from "@/lib/site-settings";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const t = await getTranslations("SellerPaymentMethods");
  return { title: t("title") };
}

export default async function SellerPaymentMethodsPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const t = await getTranslations("SellerPaymentMethods");

  const profile = await resolveSellerProfile(session);
  if (!profile || profile.status !== "APPROVED") redirect("/access-denied");

  const verified = await readVerifiedNumbers(profile.id);
  const history = await readVerifiedHistory(profile.id);

  const enabledSettings = await getSiteSettings([
    SITE_SETTING_KEYS.paymentBkash,
    SITE_SETTING_KEYS.paymentNagad,
    SITE_SETTING_KEYS.paymentRocket,
    SITE_SETTING_KEYS.paymentUpay,
    SITE_SETTING_KEYS.paymentBank,
  ]);
  const enabled = (key: string) => enabledSettings[key] !== false;
  const enabledMethods: ("BKASH" | "NAGAD" | "ROCKET" | "UPAY" | "BANK")[] = [];
  if (enabled(SITE_SETTING_KEYS.paymentBkash)) enabledMethods.push("BKASH");
  if (enabled(SITE_SETTING_KEYS.paymentNagad)) enabledMethods.push("NAGAD");
  if (enabled(SITE_SETTING_KEYS.paymentRocket)) enabledMethods.push("ROCKET");
  if (enabled(SITE_SETTING_KEYS.paymentUpay)) enabledMethods.push("UPAY");
  if (enabled(SITE_SETTING_KEYS.paymentBank)) enabledMethods.push("BANK");
  if (enabledMethods.length === 0) enabledMethods.push("BKASH");

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold">{t("title")}</h1>
      <PaymentMethodsForm
        methods={{
          bkashNumber: profile.bkashNumber,
          nagadNumber: profile.nagadNumber,
          rocketNumber: profile.rocketNumber,
          upayNumber: profile.upayNumber,
          bankName: profile.bankName,
          bankAccountName: profile.bankAccountName,
          bankAccountNo: profile.bankAccountNo,
        }}
        verified={verified}
        savedNumbers={history}
        enabledMethods={enabledMethods}
      />
    </div>
  );
}
