import { prisma } from "@/lib/prisma";
import {
  resolveSellerCouponStatus,
  type SellerCoupon,
  type StoredSellerCoupon,
} from "@/lib/coupons";

export function sellerCouponSettingKey(sellerId: string) {
  return `seller-coupons:${sellerId}`;
}

export async function getSellerCoupons(sellerId: string): Promise<SellerCoupon[]> {
  const setting = await prisma.siteSetting.findUnique({
    where: { key: sellerCouponSettingKey(sellerId) },
  });

  const raw = Array.isArray(setting?.value) ? setting.value : [];
  return raw
    .filter((entry): entry is StoredSellerCoupon => {
      if (!entry || typeof entry !== "object") return false;
      const row = entry as Record<string, unknown>;
      return typeof row.id === "string" && typeof row.code === "string";
    })
    .map((coupon) => ({
      ...coupon,
      tool: coupon.tool ?? "REGULAR_VOUCHER",
      status: resolveSellerCouponStatus(coupon),
    }))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

// ক্রেতার চেকআউটে কোড দিয়ে সেলারের ভাউচার খুঁজতে সব সেলারের ভাউচার স্ক্যান করা হয়
export async function findSellerVoucherByCode(
  code: string
): Promise<{ sellerId: string; coupon: StoredSellerCoupon } | null> {
  const target = code.trim().toUpperCase();
  const settings = await prisma.siteSetting.findMany({
    where: { key: { startsWith: "seller-coupons:" } },
  });
  for (const setting of settings) {
    const raw = Array.isArray(setting.value) ? setting.value : [];
    for (const entry of raw) {
      if (!entry || typeof entry !== "object") continue;
      const row = entry as StoredSellerCoupon;
      if (typeof row.code !== "string" || typeof row.id !== "string") continue;
      if (row.code.toUpperCase() !== target) continue;
      if (row.tool !== "REGULAR_VOUCHER" && row.tool !== "OTHER_VOUCHER") continue;
      if (row.type !== "PERCENT" && row.type !== "FIXED") continue;
      return {
        sellerId: setting.key.slice("seller-coupons:".length),
        coupon: { ...row, tool: row.tool ?? "REGULAR_VOUCHER" },
      };
    }
  }
  return null;
}

export type CouponUsageSummary = {
  totalCoupons: number;
  activeCoupons: number;
  expiredCoupons: number;
  totalUses: number;
  totalUsageLimit: number;
  remainingUses: number;
};

export function couponUsageSummary(coupons: SellerCoupon[]): CouponUsageSummary {
  const active = coupons.filter((coupon) => coupon.status === "ACTIVE").length;
  const expired = coupons.filter(
    (coupon) => coupon.status === "EXPIRED" || coupon.status === "INACTIVE"
  ).length;
  const limited = coupons.filter((coupon) => coupon.usageLimit != null);

  return {
    totalCoupons: coupons.length,
    activeCoupons: active,
    expiredCoupons: expired,
    totalUses: coupons.reduce((sum, coupon) => sum + coupon.usedCount, 0),
    totalUsageLimit: limited.reduce((sum, coupon) => sum + (coupon.usageLimit ?? 0), 0),
    remainingUses: limited.reduce(
      (sum, coupon) => sum + Math.max(0, (coupon.usageLimit ?? 0) - coupon.usedCount),
      0
    ),
  };
}
