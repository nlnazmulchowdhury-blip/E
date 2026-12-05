"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { CAMPAIGN_TYPES, type StoredCampaign } from "@/lib/campaigns";
import { sellerCampaignSettingKey } from "@/lib/seller-marketing";

export type CampaignState = {
  errors?: Record<string, string[]>;
  message?: string;
};

async function requireSeller() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const profile = await prisma.sellerProfile.findUnique({
    where: { userId: session.user.id },
    include: { shop: true },
  });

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
  if (!type) return { errors: { type: ["ক্যাম্পেইন টাইপ নির্বাচন করুন"] } };

  const title = String(formData.get("title") ?? "").trim();
  if (title.length < 3) {
    return { errors: { title: ["ক্যাম্পেইনের নাম কমপক্ষে ৩ অক্ষরের হতে হবে"] } };
  }

  const productIdRaw = String(formData.get("productId") ?? "").trim();
  const productId = productIdRaw || null;
  if (type.requiresProduct && !productId) {
    return { errors: { productId: ["এই ক্যাম্পেইনের জন্য একটি প্রোডাক্ট নির্বাচন করুন"] } };
  }

  let productTitle: string | null = null;
  if (productId) {
    const product = await prisma.product.findFirst({
      where: { id: productId, sellerId: profile.id, deletedAt: null },
      select: { id: true, title: true },
    });
    if (!product) {
      return { errors: { productId: ["প্রোডাক্টটি আপনার শপের নয় বা খুঁজে পাওয়া যায়নি"] } };
    }
    productTitle = product.title;
  }

  let discountValue: number | null = null;
  const discountRaw = String(formData.get("discountValue") ?? "").trim();
  if (type.discountLabel) {
    const parsed = Number(discountRaw);
    if (!discountRaw || !Number.isFinite(parsed) || parsed <= 0) {
      return { errors: { discountValue: ["একটি সঠিক ছাড়ের পরিমাণ দিন"] } };
    }
    if (type.value === "PERCENTAGE_DISCOUNT" && parsed > 100) {
      return { errors: { discountValue: ["শতাংশ ছাড় ১০০-এর বেশি হতে পারে না"] } };
    }
    discountValue = parsed;
  }

  const startsAt = parseBdDate(String(formData.get("startsAt") ?? ""));
  const endsAt = parseBdDate(String(formData.get("endsAt") ?? ""));
  if (!startsAt) return { errors: { startsAt: ["শুরুর তারিখ ও সময় দিন"] } };
  if (!endsAt) return { errors: { endsAt: ["শেষের তারিখ ও সময় দিন"] } };
  if (endsAt.getTime() <= startsAt.getTime()) {
    return { errors: { endsAt: ["শেষের সময় শুরুর সময়ের পরে হতে হবে"] } };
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
      ? "রিকোয়েস্ট জমা হয়েছে — অ্যাডমিন অনুমোদনের অপেক্ষায়।"
      : status === "ACTIVE"
        ? "ক্যাম্পেইন তৈরি হয়েছে এবং এখনই চালু হয়েছে।"
        : status === "SCHEDULED"
          ? "ক্যাম্পেইন শিডিউল হয়েছে — নির্ধারিত সময়ে চালু হবে।"
          : "ক্যাম্পেইন তৈরি হয়েছে।",
  };
}
