"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { resolveSellerProfile } from "@/lib/seller-context";
import { getTranslations } from "next-intl/server";
import { CAMPAIGN_TYPES, type StoredCampaign } from "@/lib/campaigns";
import { sellerCampaignSettingKey } from "@/lib/seller-marketing";

export type CampaignState = {
  errors?: Record<string, string[]>;
  message?: string;
};

export type FreeDeliveryState = {
  ok?: boolean;
  message?: string;
};

// পণ্যভিত্তিক ফ্রি ডেলিভারি চালু/বন্ধ — শুধু নিজের পণ্যে
export async function setProductFreeDelivery(
  productId: string,
  freeDelivery: boolean
): Promise<FreeDeliveryState> {
  const profile = await requireSeller();
  const updated = await prisma.product.updateMany({
    where: { id: productId, sellerId: profile.id, deletedAt: null },
    data: { freeDelivery: Boolean(freeDelivery) },
  });
  if (updated.count === 0) {
    return { ok: false, message: "প্রোডাক্ট খুঁজে পাওয়া যায়নি" };
  }
  revalidatePath("/seller/marketing");
  revalidatePath("/seller/products");
  return { ok: true };
}

async function requireSeller() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const profile = await resolveSellerProfile(session);

  if (!profile || profile.status !== "APPROVED" || profile.deletedAt || !profile.shop) {
    redirect("/access-denied");
  }

  return profile;
}

function parseBdDate(value: string) {
  const match = value.match(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/);
  if (!match) return null;
  const date = new Date(`${match[0]}:00+06:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

export async function createCampaign(
  _prevState: CampaignState,
  formData: FormData
): Promise<CampaignState> {
  const profile = await requireSeller();

  const typeRaw = String(formData.get("type") ?? "");
  const type = CAMPAIGN_TYPES.find((option) => option.value === typeRaw);
  const t = await getTranslations("SellerCampaignForm");
  if (!type) return { errors: { type: [t("errType")] } };

  const title = String(formData.get("title") ?? "").trim();
  if (title.length < 3) {
    return { errors: { title: [t("errTitle")] } };
  }

  const productIdRaw = String(formData.get("productId") ?? "").trim();
  const productId = productIdRaw || null;
  if (type.requiresProduct && !productId) {
    return { errors: { productId: [t("errProduct")] } };
  }

  let productTitle: string | null = null;
  if (productId) {
    const product = await prisma.product.findFirst({
      where: { id: productId, sellerId: profile.id, deletedAt: null },
      select: { id: true, title: true },
    });
    if (!product) {
      return { errors: { productId: [t("errProductOwn")] } };
    }
    productTitle = product.title;
  }

  let discountValue: number | null = null;
  const discountRaw = String(formData.get("discountValue") ?? "").trim();
  if (type.discountKey) {
    const parsed = Number(discountRaw);
    if (!discountRaw || !Number.isFinite(parsed) || parsed <= 0) {
      return { errors: { discountValue: [t("errDiscount")] } };
    }
    if (type.value === "PERCENTAGE_DISCOUNT" && parsed > 100) {
      return { errors: { discountValue: [t("errPercent")] } };
    }
    discountValue = parsed;
  }

  const startsAt = parseBdDate(String(formData.get("startsAt") ?? ""));
  const endsAt = parseBdDate(String(formData.get("endsAt") ?? ""));
  if (!startsAt) return { errors: { startsAt: [t("errStart")] } };
  if (!endsAt) return { errors: { endsAt: [t("errEnd")] } };
  if (endsAt.getTime() <= startsAt.getTime()) {
    return { errors: { endsAt: [t("errEndAfter")] } };
  }

  const now = Date.now();
  const status: StoredCampaign["status"] = type.isRequest
    ? "PENDING_APPROVAL"
    : startsAt.getTime() > now
      ? "SCHEDULED"
      : endsAt.getTime() < now
        ? "COMPLETED"
        : "ACTIVE";

  const campaign: StoredCampaign = {
    id: crypto.randomUUID(),
    type: type.value,
    title,
    productId,
    productTitle,
    discountValue,
    startsAt: startsAt.toISOString(),
    endsAt: endsAt.toISOString(),
    status,
    createdAt: new Date().toISOString(),
  };

  const key = sellerCampaignSettingKey(profile.id);
  const setting = await prisma.siteSetting.findUnique({ where: { key } });
  const existing = Array.isArray(setting?.value) ? (setting.value as unknown[]) : [];

  await prisma.siteSetting.upsert({
    where: { key },
    create: { key, value: [campaign] as Prisma.InputJsonValue },
    update: { value: [...existing, campaign] as Prisma.InputJsonValue },
  });

  revalidatePath("/seller/marketing");

  return {
    message: type.isRequest
      ? t("msgRequest")
      : status === "ACTIVE"
        ? t("msgActive")
        : status === "SCHEDULED"
          ? t("msgScheduled")
          : t("msgCreated"),
  };
}
