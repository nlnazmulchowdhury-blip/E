import { prisma } from "@/lib/prisma";

export type SellerTier = "BRONZE" | "SILVER" | "GOLD";

export const TIER_BENEFITS: Record<SellerTier, { commission: number; payoutDays: number; label: string }> = {
  BRONZE: { commission: 10, payoutDays: 7, label: "Bronze" },
  SILVER: { commission: 8, payoutDays: 3, label: "Silver" },
  GOLD: { commission: 5, payoutDays: 1, label: "Gold" },
};

export async function computeSellerTier(sellerId: string): Promise<SellerTier> {
  const [deliveredCount, totalCount, cancelledCount, lateCount, reviews] = await Promise.all([
    prisma.order.count({ where: { sellerId, status: "DELIVERED" } }),
    prisma.order.count({ where: { sellerId } }),
    prisma.order.count({ where: { sellerId, status: "CANCELLED" } }),
    prisma.order.count({ where: { sellerId, slaPenaltyApplied: true } }),
    prisma.review.findMany({
      where: { product: { sellerId } },
      select: { rating: true },
    }),
  ]);

  const rating = reviews.length > 0 ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : 0;
  const cancellationRate = totalCount > 0 ? cancelledCount / totalCount : 0;
  const lateDispatchRate = totalCount > 0 ? lateCount / totalCount : 0;

  let tier: SellerTier = "BRONZE";
  if (deliveredCount >= 200 && rating >= 4.5 && cancellationRate < 0.01) {
    tier = "GOLD";
  } else if (deliveredCount >= 50 && rating >= 4.0 && cancellationRate < 0.02 && lateDispatchRate < 0.05) {
    tier = "SILVER";
  }

  const commissionRate = TIER_BENEFITS[tier].commission;
  await prisma.sellerProfile.update({ where: { id: sellerId }, data: { tier, commissionRate } });
  return tier;
}
