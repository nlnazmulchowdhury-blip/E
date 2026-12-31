import { prisma } from "@/lib/prisma";
import { CACHE_TTL, cached } from "@/lib/cache";

export const COMMISSION_SETTING_KEY = "commission.defaultRate";
export const DEFAULT_COMMISSION_RATE = 5;

// হিরো ব্যানার কত সেকেন্ড পর পর বদলাবে
export const DEFAULT_BANNER_INTERVAL_SECONDS = 5;

// অ্যাডমিন সেটিংস পেজ থেকে এডিটযোগ্য সাইট সেটিংস কী
export const SITE_SETTING_KEYS = {
  siteName: "site.name",
  siteTagline: "site.tagline",
  supportPhone: "site.supportPhone",
  supportEmail: "site.supportEmail",
  orderPhone: "site.orderPhone",
  announcement: "site.announcement",
  showFlashSale: "homepage.showFlashSale",
  showNewArrivals: "homepage.showNewArrivals",
  showBestRated: "homepage.showBestRated",
  bannerInterval: "homepage.bannerInterval",
  // ফুটার কন্টেন্ট
  footerTagline: "footer.tagline",
  footerHotline: "footer.hotline",
  footerEmail: "footer.email",
  footerAddress: "footer.address",
  footerPaymentMethods: "footer.paymentMethods",
  footerCopyright: "footer.copyright",
  footerShowQuickLinks: "footer.showQuickLinks",
  footerShowCustomerService: "footer.showCustomerService",
  footerShowContact: "footer.showContact",
  footerShowPaymentMethods: "footer.showPaymentMethods",
  paymentBkash: "payment.method.bkash",
  paymentNagad: "payment.method.nagad",
  paymentRocket: "payment.method.rocket",
  paymentUpay: "payment.method.upay",
  paymentBank: "payment.method.bank",
  paymentBkashNumber: "payment.setup.bkashNumber",
  paymentNagadNumber: "payment.setup.nagadNumber",
  paymentRocketNumber: "payment.setup.rocketNumber",
  paymentUpayNumber: "payment.setup.upayNumber",
  paymentBankName: "payment.setup.bankName",
  paymentBankAccountName: "payment.setup.bankAccountName",
  paymentBankAccountNo: "payment.setup.bankAccountNo",
  paymentEpsMerchantId: "payment.setup.epsMerchantId",
  paymentEpsStoreId: "payment.setup.epsStoreId",
  paymentEpsUsername: "payment.setup.epsUsername",
  paymentEpsPassword: "payment.setup.epsPassword",
  paymentEpsHashKey: "payment.setup.epsHashKey",
  paymentEpsBaseUrl: "payment.setup.epsBaseUrl",
  paymentLogoEps: "payment.logo.eps",
  paymentLogoCod: "payment.logo.cod",
  paymentLogoBkash: "payment.logo.bkash",
  paymentLogoNagad: "payment.logo.nagad",
  // সেলার প্যানেল নিয়ন্ত্রণ (অ্যাডমিন)
  sellerPanelModules: "sellerPanel.modules",
  sellerPanelAnnouncement: "sellerPanel.announcement",
  sellerPanelAutoApproveProducts: "sellerPanel.autoApproveProducts",
  sellerPanelMinWithdrawal: "sellerPanel.minWithdrawal",
} as const;

export const PAYMENT_LOGO_KEYS: Record<string, string> = {
  EPS: SITE_SETTING_KEYS.paymentLogoEps,
  COD: SITE_SETTING_KEYS.paymentLogoCod,
  BKASH: SITE_SETTING_KEYS.paymentLogoBkash,
  NAGAD: SITE_SETTING_KEYS.paymentLogoNagad,
};

const KNOWN_KEYS: string[] = [...Object.values(SITE_SETTING_KEYS), COMMISSION_SETTING_KEY];
const SETTINGS_CACHE_KEY = "site-settings";

// সব সেটিং এক কুয়েরিতে এনে ক্যাশ করি — হোম পেজ, প্রোডাক্ট পেজ (অর্ডার ফোন),
// অ্যাডমিন সেটিংস পেজ সবখানেই আলাদা কুয়েরি লাগত, প্রতিটির জন্য নতুন কানেকশন।
async function settingsSnapshot(): Promise<Record<string, unknown>> {
  return cached(SETTINGS_CACHE_KEY, CACHE_TTL, async () => {
    const rows = await prisma.siteSetting.findMany({ where: { key: { in: KNOWN_KEYS } } });
    return Object.fromEntries(rows.map((row) => [row.key, row.value]));
  });
}

export async function getSiteSetting<T = unknown>(key: string): Promise<T | null> {
  if (!KNOWN_KEYS.includes(key)) {
    const row = await prisma.siteSetting.findUnique({ where: { key } });
    return (row?.value as T) ?? null;
  }
  const all = await settingsSnapshot();
  return (all[key] as T) ?? null;
}

// একসাথে কয়েকটি সেটিং দরকার হলে এক কুয়েরিতেই সব এনে দেয়
export async function getSiteSettings(keys: readonly string[]): Promise<Record<string, unknown>> {
  if (keys.some((key) => !KNOWN_KEYS.includes(key))) {
    const rows = await prisma.siteSetting.findMany({ where: { key: { in: [...keys] } } });
    return Object.fromEntries(rows.map((row) => [row.key, row.value]));
  }
  const all = await settingsSnapshot();
  return Object.fromEntries(keys.map((key) => [key, all[key]]));
}

// পেমেন্ট মেথড অনুযায়ী অ্যাডমিন-আপলোড করা লোগোর URL
// (যে মেথডের লোগো সেট করা নেই সেটি null)
export async function getPaymentLogos(): Promise<Record<string, string | null>> {
  const methods = Object.keys(PAYMENT_LOGO_KEYS);
  const values = await getSiteSettings(methods.map((m) => PAYMENT_LOGO_KEYS[m]));
  return Object.fromEntries(
    methods.map((m) => {
      const value = values[PAYMENT_LOGO_KEYS[m]];
      return [m, typeof value === "string" && value ? value : null];
    })
  );
}

export async function getBannerIntervalSeconds(): Promise<number> {
  const value = await getSiteSetting<number>(SITE_SETTING_KEYS.bannerInterval);
  return typeof value === "number" && value >= 2 && value <= 60
    ? Math.round(value)
    : DEFAULT_BANNER_INTERVAL_SECONDS;
}

export async function getDefaultCommissionRate(): Promise<number> {
  const value = await getSiteSetting<number>(COMMISSION_SETTING_KEY);
  return typeof value === "number" ? value : DEFAULT_COMMISSION_RATE;
}
