export type SellerCouponType = "PERCENT" | "FIXED";
export type SellerCouponStatus = "ACTIVE" | "SCHEDULED" | "EXPIRED" | "INACTIVE";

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
  return type === "PERCENT" ? `${value}%` : `৳${value}`;
}
