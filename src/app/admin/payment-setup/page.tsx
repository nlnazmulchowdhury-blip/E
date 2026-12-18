import { getSiteSetting, SITE_SETTING_KEYS } from "@/lib/site-settings";
import { requireAdminOrStaff } from "@/lib/permissions";
import { PaymentSetupForm } from "@/components/admin/payment-setup-form";

export const dynamic = "force-dynamic";

export const metadata = { title: "পেমেন্ট সেটআপ" };

export default async function AdminPaymentSetupPage() {
  await requireAdminOrStaff("settings");

  const [
    bkashNumber,
    nagadNumber,
    rocketNumber,
    upayNumber,
    bankName,
    bankAccountName,
    bankAccountNo,
    epsMerchantId,
    epsStoreId,
    epsUsername,
    epsPassword,
    epsHashKey,
    epsBaseUrl,
    epsLogo,
    codLogo,
    bkashLogo,
    nagadLogo,
  ] = await Promise.all([
    getSiteSetting<string>(SITE_SETTING_KEYS.paymentBkashNumber),
    getSiteSetting<string>(SITE_SETTING_KEYS.paymentNagadNumber),
    getSiteSetting<string>(SITE_SETTING_KEYS.paymentRocketNumber),
    getSiteSetting<string>(SITE_SETTING_KEYS.paymentUpayNumber),
    getSiteSetting<string>(SITE_SETTING_KEYS.paymentBankName),
    getSiteSetting<string>(SITE_SETTING_KEYS.paymentBankAccountName),
    getSiteSetting<string>(SITE_SETTING_KEYS.paymentBankAccountNo),
    getSiteSetting<string>(SITE_SETTING_KEYS.paymentEpsMerchantId),
    getSiteSetting<string>(SITE_SETTING_KEYS.paymentEpsStoreId),
    getSiteSetting<string>(SITE_SETTING_KEYS.paymentEpsUsername),
    getSiteSetting<string>(SITE_SETTING_KEYS.paymentEpsPassword),
    getSiteSetting<string>(SITE_SETTING_KEYS.paymentEpsHashKey),
    getSiteSetting<string>(SITE_SETTING_KEYS.paymentEpsBaseUrl),
    getSiteSetting<string>(SITE_SETTING_KEYS.paymentLogoEps),
    getSiteSetting<string>(SITE_SETTING_KEYS.paymentLogoCod),
    getSiteSetting<string>(SITE_SETTING_KEYS.paymentLogoBkash),
    getSiteSetting<string>(SITE_SETTING_KEYS.paymentLogoNagad),
  ]);

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-1 text-2xl font-bold">পেমেন্ট সেটআপ</h1>
      <p className="mb-6 text-sm text-muted-foreground">
        প্ল্যাটফর্মের বিকাশ, নগদ, রকেট, উপায়, ব্যাংক ও EPS বিবরণ সেট করুন
      </p>
      <div className="rounded-xl border bg-card p-5">
        <PaymentSetupForm
          defaults={{
            bkashNumber: bkashNumber ?? "",
            nagadNumber: nagadNumber ?? "",
            rocketNumber: rocketNumber ?? "",
            upayNumber: upayNumber ?? "",
            bankName: bankName ?? "",
            bankAccountName: bankAccountName ?? "",
            bankAccountNo: bankAccountNo ?? "",
            epsMerchantId: epsMerchantId ?? "",
            epsStoreId: epsStoreId ?? "",
            epsUsername: epsUsername ?? "",
            epsPassword: epsPassword ?? "",
            epsHashKey: epsHashKey ?? "",
            epsBaseUrl: epsBaseUrl ?? "",
            epsLogo: epsLogo ?? "",
            codLogo: codLogo ?? "",
            bkashLogo: bkashLogo ?? "",
            nagadLogo: nagadLogo ?? "",
          }}
        />
      </div>
    </div>
  );
}
