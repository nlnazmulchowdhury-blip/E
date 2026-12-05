import { prisma } from "@/lib/prisma";
import {
  resolveCampaignStatus,
  type CampaignStatus,
  type SellerCampaign,
  type StoredCampaign,
} from "@/lib/campaigns";

export function sellerCampaignSettingKey(sellerId: string) {
  return `seller-campaigns:${sellerId}`;
}

export async function getSellerCampaigns(sellerId: string): Promise<SellerCampaign[]> {
  const setting = await prisma.siteSetting.findUnique({
    where: { key: sellerCampaignSettingKey(sellerId) },
  });

  const raw = Array.isArray(setting?.value) ? setting.value : [];
  const campaigns = raw
    .filter((entry): entry is StoredCampaign => {
      if (!entry || typeof entry !== "object") return false;
      const row = entry as Record<string, unknown>;
      return typeof row.id === "string" && typeof row.title === "string";
    })
    .map((campaign) => ({
      ...campaign,
      status: resolveCampaignStatus(campaign),
      units: 0,
      revenue: 0,
    }));

  campaigns.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  return attachPerformance(sellerId, campaigns);
}

async function attachPerformance(sellerId: string, campaigns: SellerCampaign[]) {
  const productCampaigns = campaigns.filter(
    (campaign) =>
      campaign.productId &&
      !Number.isNaN(new Date(campaign.startsAt).getTime()) &&
      !Number.isNaN(new Date(campaign.endsAt).getTime())
  );
  if (productCampaigns.length === 0) return campaigns;

  const starts = productCampaigns.map((campaign) => new Date(campaign.startsAt).getTime());
  const ends = productCampaigns.map((campaign) => new Date(campaign.endsAt).getTime());
  const minStart = new Date(Math.min(...starts));
  const maxEnd = new Date(Math.max(...ends));

  const items = await prisma.orderItem.findMany({
    where: {
      sellerId,
      productId: { in: productCampaigns.map((campaign) => campaign.productId!) },
      order: {
        createdAt: { gte: minStart, lt: maxEnd },
        status: { notIn: ["CANCELLED", "REFUNDED", "RETURNED"] },
      },
    },
    select: {
      productId: true,
      quantity: true,
      price: true,
      order: { select: { createdAt: true } },
    },
  });

  return campaigns.map((campaign) => {
    if (!campaign.productId) return campaign;
    const start = new Date(campaign.startsAt).getTime();
    const end = new Date(campaign.endsAt).getTime();

    const matched = items.filter(
      (item) =>
        item.productId === campaign.productId &&
        item.order.createdAt.getTime() >= start &&
        item.order.createdAt.getTime() <= end
    );

    return {
      ...campaign,
      units: matched.reduce((sum, item) => sum + item.quantity, 0),
      revenue: matched.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0),
    };
  });
}

export type CampaignPerformanceSummary = {
  totalCampaigns: number;
  activeCampaigns: number;
  scheduledCampaigns: number;
  pendingRequests: number;
  totalUnits: number;
  totalRevenue: number;
};

export function campaignPerformanceSummary(campaigns: SellerCampaign[]): CampaignPerformanceSummary {
  const count = (status: CampaignStatus) => campaigns.filter((c) => c.status === status).length;

  return {
    totalCampaigns: campaigns.length,
    activeCampaigns: count("ACTIVE"),
    scheduledCampaigns: count("SCHEDULED"),
    pendingRequests: count("PENDING_APPROVAL"),
    totalUnits: campaigns.reduce((sum, campaign) => sum + campaign.units, 0),
    totalRevenue: campaigns.reduce((sum, campaign) => sum + campaign.revenue, 0),
  };
}
