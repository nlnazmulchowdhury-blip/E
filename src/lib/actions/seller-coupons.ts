"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { resolveSellerProfile } from "@/lib/seller-context";
import {
  isPromoTool,
  type PromoTool,
  type SellerCouponType,
  type StoredSellerCoupon,
} from "@/lib/coupons";
import { sellerCouponSettingKey } from "@/lib/seller-coupons";

export type SellerCouponState = {
  errors?: Record<string, string[]>;
  message?: string;
};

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

function optionalNumber(value: FormDataEntryValue | null) {
  const text = String(value ?? "").trim();
  if (!text) return null;
  const parsed = Number(text);
  return Number.isFinite(parsed) ? parsed : NaN;
}

const TOOL_TYPE: Record<PromoTool, SellerCouponType | null> = {
  REGULAR_VOUCHER: null,
  OTHER_VOUCHER: null,
  FREE_SHIPPING: "FREE_SHIPPING",
  FLEXI_COMBO: "COMBO",
  EARLY_BIRD: "EARLY_BIRD",
  COINS: "COINS",
};

const TOOL_CODE_PREFIX: Record<PromoTool, string> = {
  REGULAR_VOUCHER: "VCH",
  OTHER_VOUCHER: "VCH",
  FREE_SHIPPING: "FS",
  FLEXI_COMBO: "COMBO",
  EARLY_BIRD: "EB",
  COINS: "COIN",
};

function autoCode(tool: PromoTool) {
  const random = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `${TOOL_CODE_PREFIX[tool]}-${random}`;
}

export async function createSellerCoupon(
  _prevState: SellerCouponState,
  formData: FormData
): Promise<SellerCouponState> {
  const profile = await requireSeller();

  const productIdRaw = String(formData.get("productId") ?? "").trim();
  const productId = productIdRaw || null;

  const toolRaw = String(formData.get("tool") ?? "REGULAR_VOUCHER");
  const tool: PromoTool = isPromoTool(toolRaw) ? toolRaw : "REGULAR_VOUCHER";
  const isVoucher = tool === "REGULAR_VOUCHER" || tool === "OTHER_VOUCHER";

  // ভাউচারে কোড লাগবে; অন্য টুলে কোড নিজে তৈরি হবে
  let code = "";
  if (isVoucher) {
    code = String(formData.get("code") ?? "")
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
  } else {
    code = autoCode(tool);
  }

  // ধরন ঠিক করা
  let type: SellerCouponType;
  if (isVoucher) {
    const typeRaw = String(formData.get("type") ?? "");
    if (typeRaw !== "PERCENT" && typeRaw !== "FIXED") {
      return { errors: { type: ["ডিসকাউন্টের ধরন নির্বাচন করুন"] } };
    }
    type = typeRaw;
  } else {
    type = TOOL_TYPE[tool] as SellerCouponType;
  }

  // মান যাচাই
  let value = 0;
  if (type !== "FREE_SHIPPING") {
    value = Number(String(formData.get("value") ?? "").trim());
    if (!Number.isFinite(value) || value <= 0) {
      return { errors: { value: ["সঠিক ডিসকাউন্ট মান দিন"] } };
    }
    const maxValue = type === "FIXED" ? Number.MAX_SAFE_INTEGER : 100;
    if (value > maxValue) {
      return { errors: { value: ["শতাংশ ছাড় ১০০-এর বেশি হতে পারে না"] } };
    }
  }

  // ফ্লেক্সি কম্বো: কতটি কিনলে ছাড়
  let buyQuantity: number | null = null;
  if (type === "COMBO") {
    const qty = optionalNumber(formData.get("buyQuantity"));
    if (qty == null || Number.isNaN(qty) || !Number.isInteger(qty) || qty < 2) {
      return { errors: { buyQuantity: ["কমপক্ষে ২টি পণ্য দিন (পূর্ণ সংখ্যা)"] } };
    }
    buyQuantity = qty;
  }

  const minOrderAmount = optionalNumber(formData.get("minOrderAmount"));
  if (Number.isNaN(minOrderAmount) || (minOrderAmount != null && minOrderAmount < 0)) {
    return { errors: { minOrderAmount: ["সঠিক সর্বনিম্ন অর্ডার মান দিন"] } };
  }

  let maxDiscount: number | null = null;
  if (type === "PERCENT") {
    maxDiscount = optionalNumber(formData.get("maxDiscount"));
    if (Number.isNaN(maxDiscount) || (maxDiscount != null && maxDiscount <= 0)) {
      return { errors: { maxDiscount: ["সঠিক সর্বোচ্চ ছাড়ের মান দিন"] } };
    }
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

  // নির্দিষ্ট প্রোডাক্টে ছাড় দিতে চাইলে প্রোডাক্টটি সেলারের নিজের হতে হবে
  let productTitle: string | null = null;
  if (productId) {
    const product = await prisma.product.findFirst({
      where: { id: productId, sellerId: profile.id, deletedAt: null },
      select: { id: true, title: true },
    });
    if (!product) {
      return { errors: { productId: ["প্রোডাক্টটি পাওয়া যায়নি বা আপনার নয়"] } };
    }
    productTitle = product.title;
  }

  const key = sellerCouponSettingKey(profile.id);
  const [setting, globalCoupon] = await Promise.all([
    prisma.siteSetting.findUnique({ where: { key } }),
    isVoucher ? prisma.coupon.findUnique({ where: { code } }) : Promise.resolve(null),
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
    tool,
    buyQuantity,
    productId,
    productTitle,
  };

  await prisma.siteSetting.upsert({
    where: { key },
    create: { key, value: [coupon] as Prisma.InputJsonValue },
    update: { value: [...existing, coupon] as Prisma.InputJsonValue },
  });

  revalidatePath("/seller/coupons");
  return { message: "প্রমোশন তৈরি হয়েছে।" };
}
