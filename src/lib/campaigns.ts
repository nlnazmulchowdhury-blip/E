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
  label: string;
  description: string;
  discountLabel: string | null;
  requiresProduct: boolean;
  isRequest: boolean;
};

export const CAMPAIGN_TYPES: CampaignTypeOption[] = [
  {
    value: "FLASH_SALE",
    label: "Flash Sale",
    description: "সীমিত সময়ের জন্য দ্রুত বিক্রি বাড়ান",
    discountLabel: "ফ্ল্যাশ প্রাইস (৳)",
    requiresProduct: true,
    isRequest: false,
  },
  {
    value: "PERCENTAGE_DISCOUNT",
    label: "Percentage Discount",
    description: "শতাংশ ছাড় দিয়ে অর্ডার বাড়ান",
    discountLabel: "ছাড় (%)",
    requiresProduct: true,
    isRequest: false,
  },
  {
    value: "FIXED_AMOUNT_DISCOUNT",
    label: "Fixed Amount Discount",
    description: "নির্দিষ্ট টাকা ছাড় দিন",
    discountLabel: "ছাড় (৳)",
    requiresProduct: true,
    isRequest: false,
  },
  {
    value: "FEATURED_PRODUCT_REQUEST",
    label: "Featured Product Request",
    description: "হোমপেজে প্রোডাক্ট ফিচার করার অনুরোধ",
    discountLabel: null,
    requiresProduct: true,
    isRequest: true,
  },
  {
    value: "PROMOTIONAL_BANNER_REQUEST",
    label: "Promotional Banner Request",
    description: "সাইটে প্রোমোশনাল ব্যানার দেখানোর অনুরোধ",
    discountLabel: null,
    requiresProduct: false,
    isRequest: true,
  },
];

export const CAMPAIGN_STATUS_LABELS: Record<CampaignStatus, string> = {
  SCHEDULED: "Scheduled",
  ACTIVE: "Active",
  COMPLETED: "Completed",
  PENDING_APPROVAL: "Pending Approval",
  REJECTED: "Rejected",
};

export function campaignTypeOption(type: CampaignType) {
  return CAMPAIGN_TYPES.find((option) => option.value === type) ?? CAMPAIGN_TYPES[0];
}

export function campaignTypeLabel(type: CampaignType) {
  return campaignTypeOption(type).label;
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
