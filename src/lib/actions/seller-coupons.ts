"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import type { SellerCouponType, StoredSellerCoupon } from "@/lib/coupons";
import { sellerCouponSettingKey } from "@/lib/seller-coupons";

export type SellerCouponState = {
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

function optionalNumber(value: FormDataEntryValue | null) {
  const text = String(value ?? "").trim();
  if (!text) return null;
  const parsed = Number(text);
  return Number.isFinite(parsed) ? parsed : NaN;
}

export async function createSellerCoupon(
  _prevState: SellerCouponState,
  formData: FormData
): Promise<SellerCouponState> {
  const profile = await requireSeller();

  const code = String(formData.get("code") ?? "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "");
  if (!/^[A-Z0-9_-]{3,32}$/.test(code)) {
    return {
      errors: {
        code: ["কোড ৩–৩২ অক্ষরের হতে হবে; শুধু A-Z, 0-9, - এবং _ ব্যবহার করুন"],
      },
    };
  }

  const typeRaw = String(formData.get("type") ?? "");
  if (typeRaw !== "PERCENT" && typeRaw !== "FIXED") {
    return { errors: { type: ["ডিসকাউন্টের ধরন নির্বাচন করুন"] } };
  }
  const type = typeRaw as SellerCouponType;

  const value = Number(String(formData.get("value") ?? "").trim());
  if (!Number.isFinite(value) || value <= 0) {
    return { errors: { value: ["সঠিক ডিসকাউন্ট মান দিন"] } };
  }
  if (type === "PERCENT" && value > 100) {
    return { errors: { value: ["শতাংশ ছাড় ১০০-এর বেশি হতে পারে না"] } };
  }

  const minOrderAmount = optionalNumber(formData.get("minOrderAmount"));
  if (Number.isNaN(minOrderAmount) || (minOrderAmount != null && minOrderAmount < 0)) {
    return { errors: { minOrderAmount: ["সঠিক সর্বনিম্ন অর্ডার মান দিন"] } };
  }

  const maxDiscount = optionalNumber(formData.get("maxDiscount"));
  if (Number.isNaN(maxDiscount) || (maxDiscount != null && maxDiscount <= 0)) {
    return { errors: { maxDiscount: ["সঠিক সর্বোচ্চ ছাড়ের মান দিন"] } };
  }

  const usageLimit = optionalNumber(formData.get("usageLimit"));
  if (
    Number.isNaN(usageLimit) ||
    (usageLimit != null && (!Number.isInteger(usageLimit) || usageLimit <= 0))
  ) {
    return { errors: { usageLimit: ["ব্যবহারের সীমা পূর্ণ সংখ্যা হতে হবে"] } };
  }

  const startsAt = parseBdDate(String(formData.get("startsAt") ?? ""));
  const endsAt = parseBdDate(String(formData.get("endsAt") ?? ""));
  if (!startsAt) return { errors: { startsAt: ["শুরুর তারিখ ও সময় দিন"] } };
  if (!endsAt) return { errors: { endsAt: ["শেষের তারিখ ও সময় দিন"] } };
  if (endsAt.getTime() <= startsAt.getTime()) {
    return { errors: { endsAt: ["মেয়াদ শেষের সময় শুরুর সময়ের পরে হতে হবে"] } };
  }

  const key = sellerCouponSettingKey(profile.id);
  const [setting, globalCoupon] = await Promise.all([
    prisma.siteSetting.findUnique({ where: { key } }),
    prisma.coupon.findUnique({ where: { code } }),
  ]);

  const existing = Array.isArray(setting?.value)
    ? (setting.value as unknown[])
    : ([] as unknown[]);

  const duplicate = existing.some((entry) => {
    if (!entry || typeof entry !== "object") return false;
    const row = entry as Record<string, unknown>;
    return String(row.code ?? "").toUpperCase() === code;
  });
  if (duplicate || globalCoupon) {
    return { errors: { code: ["এই কুপন কোড আগে থেকেই ব্যবহৃত হয়েছে"] } };
  }

  const coupon: StoredSellerCoupon = {
    id: crypto.randomUUID(),
    code,
    type,
    value,
    minOrderAmount,
    maxDiscount,
    usageLimit,
    usedCount: 0,
    startsAt: startsAt.toISOString(),
    endsAt: endsAt.toISOString(),
    isActive: formData.get("isActive") === "on",
    createdAt: new Date().toISOString(),
  };

  await prisma.siteSetting.upsert({
    where: { key },
    create: { key, value: [coupon] as Prisma.InputJsonValue },
    update: { value: [...existing, coupon] as Prisma.InputJsonValue },
  });

  revalidatePath("/seller/coupons");
  return { message: "কুপন তৈরি হয়েছে।" };
}
