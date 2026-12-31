import { getSiteSettings, SITE_SETTING_KEYS } from "@/lib/site-settings";
import {
  SELLER_PANEL_MODULES,
  type SellerPanelModuleKey,
} from "@/lib/seller-panel-modules";

export { SELLER_PANEL_MODULES };
export type { SellerPanelModuleKey };

export const DEFAULT_MIN_WITHDRAWAL = 100;

export type SellerPanelConfig = {
  modules: Record<SellerPanelModuleKey, boolean>;
  announcement: string;
  autoApproveProducts: boolean;
  minWithdrawal: number;
};

function parseModules(raw: unknown): Record<SellerPanelModuleKey, boolean> {
  const stored =
    raw && typeof raw === "object" && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};
  const modules = {} as Record<SellerPanelModuleKey, boolean>;
  for (const mod of SELLER_PANEL_MODULES) {
    modules[mod.key] = stored[mod.key] !== false;
  }
  return modules;
}

export async function getSellerPanelConfig(): Promise<SellerPanelConfig> {
  const values = await getSiteSettings([
    SITE_SETTING_KEYS.sellerPanelModules,
    SITE_SETTING_KEYS.sellerPanelAnnouncement,
    SITE_SETTING_KEYS.sellerPanelAutoApproveProducts,
    SITE_SETTING_KEYS.sellerPanelMinWithdrawal,
  ]);

  const announcement = values[SITE_SETTING_KEYS.sellerPanelAnnouncement];
  const autoApprove = values[SITE_SETTING_KEYS.sellerPanelAutoApproveProducts];
  const minWithdrawal = values[SITE_SETTING_KEYS.sellerPanelMinWithdrawal];

  return {
    modules: parseModules(values[SITE_SETTING_KEYS.sellerPanelModules]),
    announcement: typeof announcement === "string" ? announcement : "",
    autoApproveProducts: autoApprove === true,
    minWithdrawal:
      typeof minWithdrawal === "number" && Number.isFinite(minWithdrawal) && minWithdrawal >= 1
        ? Math.round(minWithdrawal)
        : DEFAULT_MIN_WITHDRAWAL,
  };
}

// কোন সেলার পেজে কোন মডিউল লাগবে — URL থেকে মডিউল বের করে
export function sellerModuleForPath(pathname: string): SellerPanelModuleKey | null {
  if (pathname === "/seller" || pathname === "/seller/") return "dashboard";
  if (pathname === "/seller/shop" || pathname.startsWith("/seller/shop/")) return "shop";
  if (pathname === "/seller/products/new") return "addProduct";
  if (
    pathname === "/seller/products/bulk" ||
    pathname === "/seller/products/bulk-upload" ||
    pathname.startsWith("/seller/products/bulk-upload/")
  ) {
    return "bulkUpload";
  }
  if (pathname === "/seller/products" || pathname.startsWith("/seller/products/")) {
    return "allProducts";
  }
  if (pathname === "/seller/orders" || pathname.startsWith("/seller/orders/")) return "orders";
  if (pathname === "/seller/shipping" || pathname.startsWith("/seller/shipping/")) return "shipping";
  if (pathname === "/seller/returns" || pathname.startsWith("/seller/returns/")) return "returnOrders";
  if (pathname === "/seller/analytics" || pathname.startsWith("/seller/analytics/")) return "analytics";
  if (pathname === "/seller/earnings" || pathname.startsWith("/seller/earnings/")) return "earnings";
  if (pathname === "/seller/transactions" || pathname.startsWith("/seller/transactions/")) {
    return "transactions";
  }
  if (pathname === "/seller/payment-methods" || pathname.startsWith("/seller/payment-methods/")) {
    return "paymentMethods";
  }
  if (pathname === "/seller/customers" || pathname.startsWith("/seller/customers/")) return "customers";
  if (pathname === "/seller/reviews" || pathname.startsWith("/seller/reviews/")) return "reviews";
  if (pathname === "/seller/marketing" || pathname.startsWith("/seller/marketing/")) return "marketing";
  if (pathname === "/seller/coupons" || pathname.startsWith("/seller/coupons/")) return "coupons";
  if (pathname === "/seller/ads" || pathname.startsWith("/seller/ads/")) return "ads";
  if (pathname === "/seller/insights" || pathname.startsWith("/seller/insights/")) return "insights";
  if (pathname === "/seller/staff" || pathname.startsWith("/seller/staff/")) return "staff";
  if (pathname === "/seller/settings" || pathname.startsWith("/seller/settings/")) return "settings";
  if (pathname === "/seller/notifications" || pathname.startsWith("/seller/notifications/")) {
    return "notifications";
  }
  if (pathname === "/seller/help" || pathname.startsWith("/seller/help/")) return "help";
  return null;
}
