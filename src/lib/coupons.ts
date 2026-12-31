export type SellerCouponType =
  | "PERCENT"
  | "FIXED"
  | "FREE_SHIPPING"
  | "COMBO"
  | "EARLY_BIRD"
  | "COINS";

export type SellerCouponStatus = "ACTIVE" | "SCHEDULED" | "EXPIRED" | "INACTIVE";

export type PromoTool =
  | "REGULAR_VOUCHER"
  | "OTHER_VOUCHER"
  | "FREE_SHIPPING"
  | "FLEXI_COMBO"
  | "EARLY_BIRD"
  | "COINS";

export type PromotionTab = "VOUCHER" | "COMBO" | "FREE_SHIPPING";

export const PROMO_TOOLS: PromoTool[] = [
  "REGULAR_VOUCHER",
  "OTHER_VOUCHER",
  "FREE_SHIPPING",
  "FLEXI_COMBO",
  "EARLY_BIRD",
  "COINS",
];

export function isPromoTool(value: string): value is PromoTool {
  return (PROMO_TOOLS as string[]).includes(value);
}

// কোন টুল কোন ট্যাবে দেখাবে
export const PROMO_TOOL_TAB: Record<PromoTool, PromotionTab> = {
  REGULAR_VOUCHER: "VOUCHER",
  OTHER_VOUCHER: "VOUCHER",
  FREE_SHIPPING: "FREE_SHIPPING",
  FLEXI_COMBO: "COMBO",
  EARLY_BIRD: "VOUCHER",
  COINS: "VOUCHER",
};

export type StoredSellerCoupon = {
  id: string;
  code: string;
  type: SellerCouponType;
  value: number;
  minOrderAmount: number | null;
  maxDiscount: number | null;
  usageLimit: number | null;
  usedCount: number;
  startsAt: string | null;
  endsAt: string | null;
  isActive: boolean;
  createdAt: string;
  tool?: PromoTool;
  buyQuantity?: number | null;
  productId?: string | null;
  productTitle?: string | null;
};

export type SellerCoupon = StoredSellerCoupon & {
  status: SellerCouponStatus;
};

export const COUPON_STATUS_LABELS: Record<SellerCouponStatus, string> = {
  ACTIVE: "Active",
  SCHEDULED: "Scheduled",
  EXPIRED: "Expired",
  INACTIVE: "Inactive",
};

export function resolveSellerCouponStatus(
  coupon: StoredSellerCoupon,
  now = Date.now()
): SellerCouponStatus {
  if (!coupon.isActive) return "INACTIVE";

  if (coupon.usageLimit != null && coupon.usedCount >= coupon.usageLimit) {
    return "EXPIRED";
  }

  const start = coupon.startsAt ? new Date(coupon.startsAt).getTime() : null;
  const end = coupon.endsAt ? new Date(coupon.endsAt).getTime() : null;

  if (start != null && !Number.isNaN(start) && now < start) return "SCHEDULED";
  if (end != null && !Number.isNaN(end) && now > end) return "EXPIRED";
  return "ACTIVE";
}

export function couponDiscountLabel(type: SellerCouponType, value: number) {
  if (type === "FREE_SHIPPING") return "Free delivery";
  return type === "FIXED" ? `৳${value}` : `${value}%`;
}
