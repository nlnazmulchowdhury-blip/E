"use server";

import { redirect } from "next/navigation";
import type { z } from "zod";
import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { resolveSellerProfile } from "@/lib/seller-context";
import { sellerApplicationSchema, shopUsernameSchema, productSchema, withdrawalSchema } from "@/lib/validation";
import { generateUniqueShopUsername, isValidShopUsername, normalizeShopUsername } from "@/lib/shop-username";
import { slugify, formatBDT } from "@/lib/format";
import { clearPaymentOtp, consumePaymentOtp, createPaymentOtp, PAYMENT_METHODS, readVerifiedHistory, removeSavedNumber, replaceSavedNumber, type PaymentMethod } from "@/lib/payment-otp";
import { deleteCloudinaryImagesByUrl } from "@/lib/cloudinary";

import { sendOtpSms, sendOtpWhatsApp } from "@/lib/sms";

export type SellerState = {
  errors?: Record<string, string[]>;
  message?: string;
};

// সেলারের প্রতিটি অ্যাকশনে এই চেক চলে: লগইন + APPROVED সেলার প্রোফাইল + শপ
async function requireSeller() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const profile = await resolveSellerProfile(session);

  if (
    !profile ||
    profile.status !== "APPROVED" ||
    profile.deletedAt != null ||
    !profile.shop
  ) {
    redirect("/access-denied");
  }

  return { userId: session.user.id, email: session.user.email ?? null, profile, shop: profile.shop };
}

export async function applyForSeller(
  _prevState: SellerState,
  formData: FormData
): Promise<SellerState> {
  const session = await auth();
  if (!session?.user?.id) redirect("/login?callbackUrl=/become-seller");
  const userId = session.user.id;

  const existing = await prisma.sellerProfile.findUnique({
    where: { userId },
    include: { shop: true },
  });

  // সফ্ট-ডিলিট করা প্রোফাইল আগের স্ট্যাটাস (APPROVED) ধরে রাখে — আবার আবেদনও
  // করতে দেওয়া যাবে না, প্যানেলেও ঢুকতে দেওয়া যাবে না
  if (existing?.deletedAt) {
    return {
      errors: { shopName: ["আপনার সেলার অ্যাকাউন্ট বন্ধ করা হয়েছে — সাপোর্টে যোগাযোগ করুন"] },
    };
  }

  if (existing?.status === "APPROVED") redirect("/seller");
  if (existing?.status === "PENDING") {
    return { message: "আপনার আবেদন ইতিমধ্যে জমা আছে — অ্যাডমিন অনুমোদনের অপেক্ষায়" };
  }
  if (existing?.status === "SUSPENDED") {
    return {
      errors: { shopName: ["আপনার শপ সাময়িকভাবে স্থগিত আছে — সাপোর্টে যোগাযোগ করুন"] },
    };
  }

  const parsed = sellerApplicationSchema.safeParse({
    shopName: formData.get("shopName"),
    description: formData.get("description"),
    phone: formData.get("phone") || "",
    address: formData.get("address") || "",
    bankName: formData.get("bankName") || "",
    bankAccountName: formData.get("bankAccountName") || "",
    bankAccountNo: formData.get("bankAccountNo") || "",
    bkashNumber: formData.get("bkashNumber") || "",
  });

  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors, message: "ফর্মে ভুল আছে" };
  }

  const d = parsed.data;
  const slug = slugify(d.shopName);

  const slugTaken = await prisma.shop.findUnique({ where: { slug } });
  if (slugTaken && slugTaken.sellerProfileId !== existing?.id) {
    return { errors: { shopName: ["এই নামে শপ আগে থেকেই আছে — অন্য নাম দিন"] } };
  }

  const bankData = {
    bankName: d.bankName || null,
    bankAccountName: d.bankAccountName || null,
    bankAccountNo: d.bankAccountNo || null,
    bkashNumber: d.bkashNumber || null,
  };
  const address = d.address || null;

  if (existing) {
    // REJECTED আবেদন — আবার আবেদন করলে প্রোফাইল ও শপ আপডেট হয়।
    // পুরোনো শপে ইউজারনেম না থাকলে র‍্যান্ডম ইউজারনেম তৈরি হয়, থাকলে অক্ষত থাকে।
    const username = existing.shop?.username || (await generateUniqueShopUsername());
    await prisma.$transaction([
      prisma.sellerProfile.update({
        where: { userId },
        data: { status: "PENDING", verifiedAt: null, rejectionReason: null, ...bankData },
      }),
      prisma.shop.update({
        where: { sellerProfileId: existing.id },
        data: { name: d.shopName, slug, username, description: d.description, address },
      }),
    ]);
  } else {
    // নতুন সেলারের শপে ইউজারনেম বাধ্যতামূলক — ডিফল্ট হিসেবে র‍্যান্ডম ইউজারনেম দিই
    const username = await generateUniqueShopUsername();
    await prisma.sellerProfile.create({
      data: {
        userId,
        ...bankData,
        shop: { create: { name: d.shopName, slug, username, description: d.description, address } },
      },
    });
  }

  if (d.phone) {
    await prisma.user.update({ where: { id: userId }, data: { phone: d.phone } });
  }

  revalidatePath("/become-seller");
  return { message: "আবেদন জমা হয়েছে — অ্যাডমিন অনুমোদন দিলেই সেলার প্যানেল পাবেন" };
}

// অনুমোদনের অপেক্ষায় থাকা সেলারও নিজের তথ্য দেখতে ও ঠিক করতে পারে।
// প্যানেলের বাকি কাজ (প্রোডাক্ট, অর্ডার, টাকা) তখনো APPROVED-এর জন্য অপেক্ষা করে।
async function requirePendingSeller() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login?callbackUrl=/seller");

  const profile = await resolveSellerProfile(session);
  if (!profile || profile.deletedAt || profile.status !== "PENDING" || !profile.shop) {
    redirect("/access-denied");
  }

  return { userId: session.user.id, profile, shop: profile.shop };
}

/** যাচাইয়ের আগে সেলার নিজের দেওয়া তথ্য আপডেট করে */
export async function updateSellerVerificationInfo(
  _prevState: SellerState,
  formData: FormData
): Promise<SellerState> {
  const { userId, profile, shop } = await requirePendingSeller();

  const parsed = sellerApplicationSchema
    .pick({
      shopName: true,
      description: true,
      phone: true,
      address: true,
      bankName: true,
      bankAccountName: true,
      bankAccountNo: true,
      bkashNumber: true,
    })
    .safeParse({
      shopName: formData.get("shopName"),
      description: formData.get("description"),
      phone: formData.get("phone") || "",
      address: formData.get("address") || "",
      bankName: formData.get("bankName") || "",
      bankAccountName: formData.get("bankAccountName") || "",
      bankAccountNo: formData.get("bankAccountNo") || "",
      bkashNumber: formData.get("bkashNumber") || "",
    });

  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors, message: "ফর্মে ভুল আছে" };
  }

  const d = parsed.data;
  const slug = slugify(d.shopName);
  const slugTaken = await prisma.shop.findUnique({ where: { slug } });
  if (slugTaken && slugTaken.id !== shop.id) {
    return { errors: { shopName: ["এই নামে শপ আগে থেকেই আছে — অন্য নাম দিন"] } };
  }

  await prisma.shop.update({
    where: { id: shop.id },
    data: {
      name: d.shopName,
      slug,
      description: d.description,
      address: d.address || null,
    },
  });

  await prisma.sellerProfile.update({
    where: { id: profile.id },
    data: {
      bankName: d.bankName || null,
      bankAccountName: d.bankAccountName || null,
      bankAccountNo: d.bankAccountNo || null,
      bkashNumber: d.bkashNumber || null,
    },
  });

  if (d.phone) {
    await prisma.user.update({ where: { id: userId }, data: { phone: d.phone } });
  }

  revalidatePath("/seller");
  return { message: "তথ্য সেভ হয়েছে — অ্যাডমিন যাচাই করে অনুমোদন দেবেন" };
}

export async function checkShopUsernameAvailability(
  username: string
): Promise<{ available: boolean | null }> {
  const session = await auth();
  if (!session?.user?.id) return { available: null };
  const profile = await resolveSellerProfile(session);
  const trimmed = normalizeShopUsername(username);
  if (!isValidShopUsername(trimmed)) return { available: null };
  const existing = await prisma.shop.findUnique({ where: { username: trimmed } });
  const available = !existing || existing.id === profile?.shop?.id;
  return { available };
}

export async function updateShopSettings(
  _prevState: SellerState,
  formData: FormData
): Promise<SellerState> {
  const { profile, shop } = await requireSeller();

  const parsed = sellerApplicationSchema.pick({
    shopName: true,
    description: true,
    address: true,
    bankName: true,
    bankAccountName: true,
    bankAccountNo: true,
    bkashNumber: true,
  }).extend({ username: shopUsernameSchema }).safeParse({
    shopName: formData.get("shopName"),
    username: formData.get("username") || "",
    description: formData.get("description"),
    address: formData.get("address") || "",
    bankName: formData.get("bankName") || "",
    bankAccountName: formData.get("bankAccountName") || "",
    bankAccountNo: formData.get("bankAccountNo") || "",
    bkashNumber: formData.get("bkashNumber") || "",
  });

  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors, message: "ফর্মে ভুল আছে" };
  }

  const d = parsed.data;
  const slug = slugify(d.shopName);
  const slugTaken = await prisma.shop.findUnique({ where: { slug } });
  if (slugTaken && slugTaken.id !== shop.id) {
    return { errors: { shopName: ["এই নামে শপ আগে থেকেই আছে — অন্য নাম দিন"] } };
  }

  const username = normalizeShopUsername(d.username);
  const usernameTaken = await prisma.shop.findUnique({ where: { username } });
  if (usernameTaken && usernameTaken.id !== shop.id) {
    return { errors: { username: ["এই ইউজারনেম আগে থেকেই ব্যবহৃত হয়েছে — অন্য ইউজারনেম দিন"] } };
  }

  const shopData: Record<string, unknown> = {
    name: d.shopName,
    slug,
    username,
    description: d.description,
    address: d.address || null,
  };
  if (formData.has("logoUrl")) {
    shopData.logoUrl = (formData.get("logoUrl") as string)?.trim() || null;
  }
  if (formData.has("bannerUrl")) {
    shopData.bannerUrl = (formData.get("bannerUrl") as string)?.trim() || null;
  }

  // লোগো/কভার বদলালে বা সরালে পুরোনো Cloudinary ছবি মুছে দিই
  const oldShopImages: string[] = [];
  const nextLogo = typeof shopData.logoUrl === "string" ? shopData.logoUrl : null;
  if (formData.has("logoUrl") && shop.logoUrl && shop.logoUrl !== nextLogo) {
    oldShopImages.push(shop.logoUrl);
  }
  const nextBanner = typeof shopData.bannerUrl === "string" ? shopData.bannerUrl : null;
  if (formData.has("bannerUrl") && shop.bannerUrl && shop.bannerUrl !== nextBanner) {
    oldShopImages.push(shop.bannerUrl);
  }

  await prisma.shop.update({
    where: { id: shop.id },
    data: shopData,
  });
  if (oldShopImages.length > 0) {
    await deleteCloudinaryImagesByUrl(oldShopImages);
  }

  const profileData: Record<string, unknown> = {};
  if (formData.has("bankName")) profileData.bankName = d.bankName || null;
  if (formData.has("bankAccountName")) profileData.bankAccountName = d.bankAccountName || null;
  if (formData.has("bankAccountNo")) profileData.bankAccountNo = d.bankAccountNo || null;
  if (formData.has("bkashNumber")) profileData.bkashNumber = d.bkashNumber || null;
  if (Object.keys(profileData).length > 0) {
    await prisma.sellerProfile.update({
      where: { id: profile.id },
      data: profileData,
    });
  }

  revalidatePath("/seller");
  revalidatePath("/seller/settings");
  return { message: "শপের তথ্য আপডেট হয়েছে" };
}


export async function updatePaymentMethods(
  _prevState: SellerState,
  formData: FormData
): Promise<SellerState> {
  const { profile } = await requireSeller();

  const bkashNumber = (formData.get("bkashNumber") as string)?.trim() || "";
  const nagadNumber = (formData.get("nagadNumber") as string)?.trim() || "";
  const rocketNumber = (formData.get("rocketNumber") as string)?.trim() || "";
  const upayNumber = (formData.get("upayNumber") as string)?.trim() || "";
  const bankName = (formData.get("bankName") as string)?.trim() || "";
  const bankAccountName = (formData.get("bankAccountName") as string)?.trim() || "";
  const bankAccountNo = (formData.get("bankAccountNo") as string)?.trim() || "";

  const mobileRe = /^01[0-9]{9}$/;
  const errors: Record<string, string[]> = {};
  if (bkashNumber && !mobileRe.test(bkashNumber)) errors.bkashNumber = ["সঠিক বিকাশ নম্বর দিন"];
  if (nagadNumber && !mobileRe.test(nagadNumber)) errors.nagadNumber = ["সঠিক নগদ নম্বর দিন"];
  if (rocketNumber && !mobileRe.test(rocketNumber)) errors.rocketNumber = ["সঠিক রকেট নম্বর দিন"];
  if (upayNumber && !mobileRe.test(upayNumber)) errors.upayNumber = ["সঠিক উপায় নম্বর দিন"];
  if (Object.keys(errors).length) {
    return { errors, message: "ফর্মে ভুল আছে" };
  }

  await prisma.sellerProfile.update({
    where: { id: profile.id },
    data: {
      bkashNumber: bkashNumber || null,
      nagadNumber: nagadNumber || null,
      rocketNumber: rocketNumber || null,
      upayNumber: upayNumber || null,
      bankName: bankName || null,
      bankAccountName: bankAccountName || null,
      bankAccountNo: bankAccountNo || null,
    },
  });

  revalidatePath("/seller/payment-methods");
  revalidatePath("/seller/earnings");
  return { message: "পেমেন্ট মেথড আপডেট হয়েছে" };
}

export type PaymentOtpState = {
  ok?: boolean;
  message?: string;
  cooldownSeconds?: number;
  // SMS সার্ভিস কনফিগার না থাকলে কোডটি স্ক্রিনে দেখানো হয়
  devCode?: string;
};

function parseMfsMethod(method: string): PaymentMethod | null {
  return (PAYMENT_METHODS as readonly string[]).includes(method) ? (method as PaymentMethod) : null;
}

const mobileRe = /^01[0-9]{9}$/;

// পেমেন্ট নম্বরে OTP পাঠানো — কোড SiteSetting-এ হ্যাশ করে রাখা হয়
export async function sendPaymentOtp(method: string, number: string): Promise<PaymentOtpState> {
  const { profile } = await requireSeller();
  const parsed = parseMfsMethod(method);
  if (!parsed) return { message: "সঠিক পেমেন্ট মেথড বেছে নিন" };

  const phone = (number ?? "").trim();
  if (!mobileRe.test(phone)) return { message: "সঠিক মোবাইল নম্বর দিন" };

  const created = await createPaymentOtp(profile.id, parsed, phone);
  if (!created.ok) {
    return {
      message: `আগেই কোড পাঠানো হয়েছে — ${created.cooldownSeconds} সেকেন্ড পরে আবার চেষ্টা করুন`,
      cooldownSeconds: created.cooldownSeconds,
    };
  }

  const sms = await sendOtpSms({ to: phone, code: created.code });
  if (!sms.ok) {
    if (sms.reason === "not-configured") {
      console.info(`[payment-otp] ${phone} → ${created.code}`);
      return {
        ok: true,
        devCode: created.code,
        message: "SMS সার্ভিস চালু নেই — কোডটি স্ক্রিনে দেখানো হচ্ছে",
      };
    }
    await clearPaymentOtp(profile.id, parsed);
    console.error(`[payment-otp] send failed → ${phone}: ${sms.status ?? ""} ${sms.detail ?? ""}`);
    return { message: "SMS পাঠানো যায়নি — আবার চেষ্টা করুন" };
  }

  return { ok: true, message: `OTP পাঠানো হয়েছে ${phone} নম্বরে` };
}

export async function sendPaymentOtpByWhatsApp(
  method: string,
  number: string
): Promise<PaymentOtpState> {
  const { profile } = await requireSeller();
  const parsed = parseMfsMethod(method);
  if (!parsed) return { message: "সঠিক পেমেন্ট মেথড বেছে নিন" };

  const phone = (number ?? "").trim();
  if (!mobileRe.test(phone)) return { message: "সঠিক মোবাইল নম্বর দিন" };

  const created = await createPaymentOtp(profile.id, parsed, phone);
  if (!created.ok) {
    return {
      message: `আগেই কোড পাঠানো হয়েছে — ${created.cooldownSeconds} সেকেন্ড পরে আবার চেষ্টা করুন`,
      cooldownSeconds: created.cooldownSeconds,
    };
  }

  const wa = await sendOtpWhatsApp({ to: phone, code: created.code });
  if (!wa.ok) {
    if (wa.reason === "not-configured") {
      console.info(`[payment-otp] ${phone} → ${created.code}`);
      return {
        ok: true,
        devCode: created.code,
        message: "WhatsApp সার্ভিস চালু নেই — কোডটি স্ক্রিনে দেখানো হচ্ছে",
      };
    }
    await clearPaymentOtp(profile.id, parsed);
    console.error(`[payment-otp] whatsapp send failed → ${phone}: ${wa.status ?? ""} ${wa.detail ?? ""}`);
    return { message: "WhatsApp-এ পাঠানো যায়নি — আবার চেষ্টা করুন" };
  }

  return { ok: true, message: `OTP পাঠানো হয়েছে ${phone} WhatsApp-এ` };
}

const PAYMENT_OTP_ERRORS: Record<string, string> = {
  missing: "আগে OTP পাঠান",
  expired: "কোডের মেয়াদ শেষ — আবার OTP পাঠান",
  locked: "অনেকবার ভুল হয়েছে — আবার OTP পাঠান",
  mismatch: "কোডটি সঠিক নয় — আবার চেষ্টা করুন",
  "number-changed": "নম্বর বদলে গেছে — নতুন নম্বরে OTP পাঠান",
};

// কোড মিললে নম্বরটি যাচাই করা হিসেবে সেভ হয়
export async function verifyPaymentOtp(
  method: string,
  number: string,
  code: string
): Promise<PaymentOtpState> {
  const { profile } = await requireSeller();
  const parsed = parseMfsMethod(method);
  if (!parsed) return { message: "সঠিক পেমেন্ট মেথড বেছে নিন" };

  const phone = (number ?? "").trim();
  const digits = (code ?? "").replace(/\D/g, "");
  if (!mobileRe.test(phone)) return { message: "সঠিক মোবাইল নম্বর দিন" };
  if (digits.length !== 4) return { message: "৪ সংখ্যার কোডটি দিন" };

  const result = await consumePaymentOtp(profile.id, parsed, phone, digits);
  if (!result.ok) return { message: PAYMENT_OTP_ERRORS[result.reason] };

  revalidatePath("/seller/payment-methods");
  return { ok: true, message: "নম্বর যাচাই হয়েছে" };
}
/** সেভ করা পেমেন্ট নম্বর মুছে দেওয়া */
export async function deleteSavedPaymentNumber(method: string, number: string): Promise<PaymentOtpState> {
  const { profile } = await requireSeller();
  const parsed = parseMfsMethod(method);
  if (!parsed) return { message: "সঠিক পেমেন্ট মেথড বেছে নিন" };

  const phone = (number ?? "").trim();
  if (!mobileRe.test(phone)) return { message: "সঠিক মোবাইল নম্বর দিন" };

  await removeSavedNumber(profile.id, parsed, phone);

  // এটাই চালু নম্বর হলে প্রোফাইলের নম্বরটাও খালি হয়ে যায়
  const field = `${parsed.toLowerCase()}Number` as "bkashNumber" | "nagadNumber" | "rocketNumber" | "upayNumber";
  if (profile[field] === phone) {
    await prisma.sellerProfile.update({ where: { id: profile.id }, data: { [field]: null } });
  }

    revalidatePath("/seller/payment-methods");
  return { ok: true, message: "নম্বরটি মুছে দেওয়া হয়েছে" };
}

/** এডিটের সময় পুরোনো নম্বরটি সেভ তালিকা থেকে সরানো হয় — প্রোফাইলের চালু নম্বর ছোঁয়া হয় না */
export async function removeSavedPaymentNumberOnly(method: string, number: string): Promise<PaymentOtpState> {
  const { profile } = await requireSeller();
  const parsed = parseMfsMethod(method);
  if (!parsed) return { message: "সঠিক পেমেন্ট মেথড বেছে নিন" };

  const phone = (number ?? "").trim();
  if (!mobileRe.test(phone)) return { message: "সঠিক মোবাইল নম্বর দিন" };

  await removeSavedNumber(profile.id, parsed, phone);

  revalidatePath("/seller/payment-methods");
  return { ok: true, message: "নম্বরটি সরানো হয়েছে" };
}

export async function updateSavedPaymentNumber(method: string, oldNumber: string, newNumber: string): Promise<PaymentOtpState> {
  const { profile } = await requireSeller();
  const parsed = parseMfsMethod(method);
  if (!parsed) return { message: "সঠিক পেমেন্ট মেথড বেছে নিন" };

  const oldPhone = (oldNumber ?? "").trim();
  const newPhone = (newNumber ?? "").trim();
  if (!mobileRe.test(oldPhone) || !mobileRe.test(newPhone)) {
    return { message: "সঠিক মোবাইল নম্বর দিন" };
  }
  if (oldPhone === newPhone) return { ok: true, message: "নম্বর একই আছে" };

  await replaceSavedNumber(profile.id, parsed, oldPhone, newPhone);

  // চালু নম্বর বদলে গেলে প্রোফাইলের ফিল্ডও বদলে যায় — তবে যাচাই এখনো হয়নি
  const field = `${parsed.toLowerCase()}Number` as "bkashNumber" | "nagadNumber" | "rocketNumber" | "upayNumber";
  if (profile[field] === oldPhone) {
    await prisma.sellerProfile.update({ where: { id: profile.id }, data: { [field]: newPhone } });
  }

  revalidatePath("/seller/payment-methods");
  return { ok: true, message: "নম্বর বদলানো হয়েছে — এখন OTP দিয়ে যাচাই করুন" };
}

/** এডিট করা নম্বরে OTP পাঠানো — আগের sendPaymentOtp-এর একই কোড পাঠায় */
export const sendPaymentOtpForEdit = sendPaymentOtp;

/** এডিট করা নম্বরের OTP মিললে তবেই যাচাই হিসেবে গণ্য হয় */
export const verifyEditedPaymentNumber = verifyPaymentOtp;

// ===== নিজের প্রোডাক্ট ম্যানেজমেন্ট =====
// সেলারের প্রোডাক্ট সবসময় PENDING হয়ে জমা হয় — অ্যাডমিন অনুমোদনের পর সাইটে দেখায়

// কমা-আলাদা তালিকা (কালার/সাইজ) — খালি ও ডুপ্লিকেট বাদ যায়
function parseList(raw: FormDataEntryValue | null): string[] {
  const items = String(raw ?? "")
    .split(",")
    .map((item) => item.trim().slice(0, 30))
    .filter(Boolean);
  return Array.from(new Set(items)).slice(0, 20);
}

// কালার/সাইজের সাথে যুক্ত ছবি — শুধু প্রোডাক্টের নিজের ছবি গ্রহণ করে
type OptionImages = { colors: Record<string, string>; sizes: Record<string, string> };

function parseOptionImages(
  formData: FormData,
  allowedKeys: { colors: string[]; sizes: string[] },
  imageUrls: string[]
): OptionImages {
  const read = (field: string) => {
    try {
      const value = JSON.parse(String(formData.get(field) ?? "{}"));
      return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  };

  const allowedUrls = new Set(imageUrls);
  const clean = (source: Record<string, unknown>, keys: string[]) => {
    const result: Record<string, string> = {};
    for (const key of keys) {
      const url = source[key];
      if (typeof url === "string" && allowedUrls.has(url)) result[key] = url;
    }
    return result;
  };

  return {
    colors: clean(read("colorImages"), allowedKeys.colors),
    sizes: clean(read("sizeImages"), allowedKeys.sizes),
  };
}

type ParsedProduct =
  | { ok: true; data: z.infer<typeof productSchema> }
  | { ok: false; errors: Record<string, string[]> };

function parseProductForm(formData: FormData): ParsedProduct {
  const parsed = productSchema.safeParse({
    title: formData.get("title"),
    description: formData.get("description"),
    price: formData.get("price"),
    compareAtPrice: formData.get("compareAtPrice") || "",
    weight: formData.get("weight") || "",
    categoryId: formData.get("categoryId"),
    stock: formData.get("stock"),
    imageUrls: formData.get("imageUrls"),
    status: "PENDING",
  });
  if (!parsed.success) {
    return { ok: false, errors: parsed.error.flatten().fieldErrors };
  }
  // সেলারের ফর্মে "আগের দাম" আবশ্যক — খালি রাখা যাবে না
  if (typeof parsed.data.compareAtPrice !== "number") {
    return { ok: false, errors: { compareAtPrice: ["আগের দাম দিন"] } };
  }
  return { ok: true, data: parsed.data };
}

async function uniqueProductSlug(title: string) {
  let slug = slugify(title);
  if (await prisma.product.findUnique({ where: { slug } })) {
    slug = `${slug}-${crypto.randomUUID().slice(0, 6)}`;
  }
  return slug;
}

export async function createSellerProduct(
  _prevState: SellerState,
  formData: FormData
): Promise<SellerState> {
  const { profile } = await requireSeller();

  const parsed = parseProductForm(formData);
  if (!parsed.ok) {
    return { errors: parsed.errors, message: "ফর্মে ভুল আছে" };
  }

  const d = parsed.data;
  const category = await prisma.category.findUnique({ where: { id: d.categoryId } });
  if (!category) {
    return { errors: { categoryId: ["ক্যাটাগরি খুঁজে পাওয়া যায়নি"] } };
  }

  const slug = await uniqueProductSlug(d.title);
  const imageUrls = d.imageUrls
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);

  const colors = parseList(formData.get("colors"));
  const sizes = parseList(formData.get("sizes"));
  const optionImages = parseOptionImages(formData, { colors, sizes }, imageUrls);

  await prisma.product.create({
    data: {
      title: d.title,
      slug,
      description: d.description,
      price: d.price,
      compareAtPrice: typeof d.compareAtPrice === "number" ? d.compareAtPrice : null,
      weight: typeof d.weight === "number" ? d.weight : null,
      status: "PENDING",
      isFlashSale: false,
      flashSalePrice: null,
      categoryId: d.categoryId,
      sellerId: profile.id,
      colors,
      sizes,
      optionImages,
      inventory: { create: { stock: d.stock } },
      images: { create: imageUrls.map((url, i) => ({ url, position: i })) },
    },
  });

  revalidatePath("/seller/products");
  return { message: "প্রোডাক্ট জমা হয়েছে — অ্যাডমিন অনুমোদনের পর সাইটে দেখাবে" };
}

export async function updateSellerProduct(
  productId: string,
  _prevState: SellerState,
  formData: FormData
): Promise<SellerState> {
  const { profile } = await requireSeller();

  // Ownership চেক: শুধু নিজের প্রোডাক্ট এডিট করা যায়
  const existing = await prisma.product.findUnique({
    where: { id: productId, sellerId: profile.id },
  });
  if (!existing || existing.deletedAt) {
    return { errors: { title: ["প্রোডাক্ট খুঁজে পাওয়া যায়নি"] } };
  }

  const parsed = parseProductForm(formData);
  if (!parsed.ok) {
    return { errors: parsed.errors, message: "ফর্মে ভুল আছে" };
  }

  const d = parsed.data;
  const category = await prisma.category.findUnique({ where: { id: d.categoryId } });
  if (!category) {
    return { errors: { categoryId: ["ক্যাটাগরি খুঁজে পাওয়া যায়নি"] } };
  }

  const slug = d.title === existing.title ? existing.slug : await uniqueProductSlug(d.title);
  const imageUrls = d.imageUrls
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);

  const colors = parseList(formData.get("colors"));
  const sizes = parseList(formData.get("sizes"));
  const optionImages = parseOptionImages(formData, { colors, sizes }, imageUrls);

  // এডিটের পর আবার অ্যাডমিন অনুমোদন লাগবে
  await prisma.product.update({
    where: { id: productId },
    data: {
      title: d.title,
      slug,
      description: d.description,
      price: d.price,
      compareAtPrice: typeof d.compareAtPrice === "number" ? d.compareAtPrice : null,
      weight: typeof d.weight === "number" ? d.weight : null,
      status: "PENDING",
      categoryId: d.categoryId,
      colors,
      sizes,
      optionImages,
    },
  });

  // বেস ইনভেন্টরি রো (variantId = null) — Prisma-র কম্পাউন্ড unique ইনপুট nullable
  // variantId সাপোর্ট করে না, তাই findFirst দিয়ে id ধরে আপডেট
  const baseInventory = await prisma.inventory.findFirst({
    where: { productId, variantId: null },
  });
  if (baseInventory) {
    await prisma.inventory.update({
      where: { id: baseInventory.id },
      data: { stock: d.stock },
    });
  }

  // প্রোডাক্ট থেকে সরানো ছবিগুলোর Cloudinary ফাইল মুছে দিই
  const oldImages = await prisma.productImage.findMany({
    where: { productId },
    select: { url: true },
  });
  const nextImageSet = new Set(imageUrls);
  await deleteCloudinaryImagesByUrl(
    oldImages.map((img) => img.url).filter((url) => !nextImageSet.has(url))
  );

  await prisma.productImage.deleteMany({ where: { productId } });
  await prisma.productImage.createMany({
    data: imageUrls.map((url, i) => ({ url, position: i, productId })),
  });

  revalidatePath("/seller/products");
  revalidatePath(`/seller/products/${productId}/edit`);
  return { message: "প্রোডাক্ট আপডেট হয়েছে — আবার অনুমোদনের অপেক্ষায়" };
}

export async function deleteSellerProduct(productId: string) {
  const { profile } = await requireSeller();

  // Ownership চেক: শুধু নিজের প্রোডাক্ট ডিলিট করা যায়
  const existing = await prisma.product.findUnique({
    where: { id: productId, sellerId: profile.id },
  });
  if (!existing || existing.deletedAt) {
    throw new Error("প্রোডাক্ট খুঁজে পাওয়া যায়নি");
  }

  // Soft delete — পুরোনো অর্ডারের রেফারেন্স অক্ষত থাকে, সাইট থেকে লুকিয়ে যায়
  await prisma.product.update({
    where: { id: productId },
    data: { deletedAt: new Date(), status: "INACTIVE" },
  });

  revalidatePath("/seller/products");
  revalidatePath("/");
}

// ===== প্রোডাক্ট লুকানো/দেখানো (সেলার) =====
// অনুমোদিত প্রোডাক্ট সেলার নিজে সাইট থেকে লুকাতে/দেখাতে পারবে —
// status INACTIVE (deletedAt null) = লুকানো, APPROVED = সাইটে দৃশ্যমান।
// soft-delete (deletedAt set) করা প্রোডাক্টে এই অ্যাকশন কাজ করে না।
export async function toggleSellerProductVisibility(productId: string) {
  const { profile } = await requireSeller();

  const existing = await prisma.product.findUnique({
    where: { id: productId, sellerId: profile.id },
  });
  if (!existing || existing.deletedAt) {
    throw new Error("প্রোডাক্ট খুঁজে পাওয়া যায়নি");
  }

  const nextStatus =
    existing.status === "APPROVED"
      ? "INACTIVE"
      : existing.status === "INACTIVE"
        ? "APPROVED"
        : null;
  if (!nextStatus) {
    throw new Error("শুধু অনুমোদিত প্রোডাক্ট লুকানো/দেখানো যায়");
  }

  await prisma.product.update({
    where: { id: productId },
    data: { status: nextStatus },
  });

  revalidatePath("/seller/products");
  revalidatePath("/");
}

// সুবিধার্থে এলিয়াস — বিভিন্ন নামে ইম্পোর্ট করা যাবে
export const toggleProductVisibility = toggleSellerProductVisibility;
export const toggleProduct = toggleSellerProductVisibility;
export const hideSellerProduct = toggleSellerProductVisibility;
export const showSellerProduct = toggleSellerProductVisibility;
export const hideProduct = toggleSellerProductVisibility;
export const showProduct = toggleSellerProductVisibility;

// ===== আয় ও উইথড্র =====

export async function requestWithdrawal(
  _prevState: SellerState,
  formData: FormData
): Promise<SellerState> {
  const { profile } = await requireSeller();

  const parsed = withdrawalSchema.safeParse({
    amount: formData.get("amount"),
    method: formData.get("method"),
  });

  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors, message: "ফর্মে ভুল আছে" };
  }

  const { amount, method } = parsed.data;

  if (method === "BANK" && (!profile.bankAccountNo || !profile.bankName)) {
    return {
      errors: { method: ["ব্যাংক তথ্য দেওয়া নেই — শপ সেটিংসে ব্যাংক তথ্য যোগ করুন"] },
    };
  }
  if (method === "BKASH" && !profile.bkashNumber) {
    return {
      errors: { method: ["বিকাশ নম্বর দেওয়া নেই — শপ সেটিংসে বিকাশ নম্বর যোগ করুন"] },
    };
  }
  if (method === "NAGAD" && !profile.nagadNumber) {
    return {
      errors: { method: ["নগদ নম্বর দেওয়া নেই — পেমেন্ট মেথড পেজে নগদ নম্বর যোগ করুন"] },
    };
  }
  if (method === "ROCKET" && !profile.rocketNumber) {
    return {
      errors: { method: ["রকেট নম্বর দেওয়া নেই — পেমেন্ট মেথড পেজে রকেট নম্বর যোগ করুন"] },
    };
  }
    if (method === "UPAY" && !profile.upayNumber) {
    return {
      errors: { method: ["উপায় নম্বর দেওয়া নেই — পেমেন্ট মেথড পেজে উপায় নম্বর যোগ করুন"] },
    };
  }

  // একাধিক সেভ নম্বরের মধ্যে অন্য একটি বাছাই করলে সেটাই চালু নম্বর হয়ে যায়
  const account = ((formData.get("account") as string) ?? "").trim();
  if (method !== "BANK" && account && mobileRe.test(account)) {
    const field = `${method.toLowerCase()}Number` as
      | "bkashNumber"
      | "nagadNumber"
      | "rocketNumber"
      | "upayNumber";
    if (profile[field] !== account) {
      const saved = await readVerifiedHistory(profile.id);
      if (!(saved[method as PaymentMethod] ?? []).includes(account)) {
        return {
          errors: { method: ["এই নম্বরটি সেভ করা নেই — পেমেন্ট মেথডে যোগ করুন"] },
        };
      }
      await prisma.sellerProfile.update({
        where: { id: profile.id },
        data: { [field]: account },
      });
    }
  }

  const balance = Number(profile.balance);
  if (amount > balance) {
    return {
      errors: {
        amount: [`আপনার ব্যালেন্স ${formatBDT(balance)} — এর বেশি তুলতে পারবেন না`],
      },
    };
  }

  // অনুরোধের সাথে সাথে ব্যালেন্স থেকে রিজার্ভ — বাতিল হলে ফেরত আসে
  await prisma.$transaction([
    prisma.withdrawal.create({
      data: { sellerId: profile.id, amount, method, status: "PENDING" },
    }),
    prisma.sellerProfile.update({
      where: { id: profile.id },
      data: { balance: { decrement: amount } },
    }),
  ]);

  revalidatePath("/seller/earnings");
  return { message: "উইথড্র রিকোয়েস্ট জমা হয়েছে — অ্যাডমিন অনুমোদনের পর টাকা পাঠানো হবে" };
}
