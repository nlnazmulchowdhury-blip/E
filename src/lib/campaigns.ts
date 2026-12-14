export type CampaignType =
  | "FLASH_SALE"
  | "PERCENTAGE_DISCOUNT"
  | "FIXED_AMOUNT_DISCOUNT"
  | "FEATURED_PRODUCT_REQUEST"
  | "PROMOTIONAL_BANNER_REQUEST";

export type CampaignStatus =
  | "SCHEDULED"
  | "ACTIVE"
  | "COMPLETED"
  | "PENDING_APPROVAL"
  | "REJECTED";

export type CampaignTypeOption = {
  value: CampaignType;
  discountKey: "flashPrice" | "percent" | "amount" | null;
  requiresProduct: boolean;
  isRequest: boolean;
};

export const CAMPAIGN_TYPES: CampaignTypeOption[] = [
  {
    value: "FLASH_SALE",
    discountKey: "flashPrice",
    requiresProduct: true,
    isRequest: false,
  },
  {
    value: "PERCENTAGE_DISCOUNT",
    discountKey: "percent",
    requiresProduct: true,
    isRequest: false,
  },
  {
    value: "FIXED_AMOUNT_DISCOUNT",
    discountKey: "amount",
    requiresProduct: true,
    isRequest: false,
  },
  {
    value: "FEATURED_PRODUCT_REQUEST",
    discountKey: null,
    requiresProduct: true,
    isRequest: true,
  },
  {
    value: "PROMOTIONAL_BANNER_REQUEST",
    discountKey: null,
    requiresProduct: false,
    isRequest: true,
  },
];

export function campaignTypeOption(type: CampaignType) {
  return CAMPAIGN_TYPES.find((option) => option.value === type) ?? CAMPAIGN_TYPES[0];
}

export function resolveCampaignStatus(
  campaign: { status: CampaignStatus; startsAt: string; endsAt: string },
  now = Date.now()
): CampaignStatus {
  if (campaign.status === "PENDING_APPROVAL" || campaign.status === "REJECTED") {
    return campaign.status;
  }

  const start = new Date(campaign.startsAt).getTime();
  const end = new Date(campaign.endsAt).getTime();
  if (Number.isNaN(start) || Number.isNaN(end)) return campaign.status;

  if (now < start) return "SCHEDULED";
  if (now > end) return "COMPLETED";
  return "ACTIVE";
}

export type StoredCampaign = {
  id: string;
  type: CampaignType;
  title: string;
  productId: string | null;
  productTitle: string | null;
  discountValue: number | null;
  startsAt: string;
  endsAt: string;
  status: CampaignStatus;
  createdAt: string;
};

export type SellerCampaign = StoredCampaign & {
  units: number;
  revenue: number;
};
