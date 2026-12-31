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
import { getSellerPanelConfig } from "@/lib/seller-panel";
import { parseAttributeValues, type AttributeData } from "@/lib/attributes";
import * as XLSX from "xlsx";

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
  if (formData.has("tinNumber")) {
    shopData.tinNumber = (formData.get("tinNumber") as string)?.trim() || null;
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
    sku: formData.get("sku") || "",
    categoryId: formData.get("categoryId"),
    stock: formData.get("stock"),
    imageUrls: formData.get("imageUrls"),
    highlights: formData.get("highlights") || "",
    videoUrl: formData.get("videoUrl") || "",
    packageLength: formData.get("packageLength") || "",
    packageWidth: formData.get("packageWidth") || "",
    packageHeight: formData.get("packageHeight") || "",
    dangerousGoods: formData.get("dangerousGoods") || "",
    warrantyType: formData.get("warrantyType") || "",
    warrantyDuration: formData.get("warrantyDuration") || "",
    warrantyPolicy: formData.get("warrantyPolicy") || "",
    returnPolicy: formData.get("returnPolicy") || "",
    freeDelivery: formData.get("freeDelivery") || "",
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

// দারাজ স্টাইলের অতিরিক্ত ঐচ্ছিক ঘরগুলো — সব খালি হলেও null/ডিফল্ট থাকে
function parseExtraProductFields(d: z.infer<typeof productSchema>) {
  const highlights = String(d.highlights ?? "")
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 10);
  const warrantyType = ["NONE", "BRAND", "SELLER"].includes(String(d.warrantyType))
    ? String(d.warrantyType)
    : null;
  return {
    highlights,
    videoUrl: d.videoUrl ? d.videoUrl : null,
    packageLength: typeof d.packageLength === "number" ? d.packageLength : null,
    packageWidth: typeof d.packageWidth === "number" ? d.packageWidth : null,
    packageHeight: typeof d.packageHeight === "number" ? d.packageHeight : null,
    dangerousGoods: d.dangerousGoods === "true" || d.dangerousGoods === "1",
    warrantyType,
    warrantyDuration: warrantyType && warrantyType !== "NONE" ? d.warrantyDuration || null : null,
    warrantyPolicy: d.warrantyPolicy ? d.warrantyPolicy : null,
    returnPolicy: d.returnPolicy ? d.returnPolicy : null,
    freeDelivery: d.freeDelivery === "true" || d.freeDelivery === "1",
  };
}

// ক্যাটাগরির DB-নির্ধারিত অ্যাট্রিবিউট (লুকানোসহ) — সেলার ফর্মের সার্ভার-যাচাইয়ের জন্য
async function loadCategoryAttributesForForm(categoryId: string): Promise<AttributeData[]> {
  const rows = await prisma.categoryAttribute?.findMany({
    where: { categoryId },
    include: { options: { orderBy: [{ sortOrder: "asc" }, { label: "asc" }] } },
    orderBy: [{ sortOrder: "asc" }, { displayName: "asc" }],
  });
  if (!rows) return [];
  return rows.map((a) => ({
    id: a.id,
    name: a.name,
    displayName: a.displayName,
    inputType: a.inputType,
    isRequired: a.isRequired,
    isFilterable: a.isFilterable,
    isVisible: a.isVisible,
    defaultValue: a.defaultValue,
    validationConfig: a.validationConfig,
    sortOrder: a.sortOrder,
    options: a.options.map((o) => ({
      id: o.id,
      label: o.label,
      value: o.value,
      sortOrder: o.sortOrder,
    })),
  }));
}

// নতুন প্রোডাক্ট/ক্যাটাগরি পরিবর্তনে: চালু + লিফ (সন্তানবিহীন) ক্যাটাগরি বাধ্যতামূলক
function validateCategoryForProduct(
  category: { isActive?: boolean; _count?: { children?: number } } | null,
  allowExistingInactive = false
) {
  if (!category) return "ক্যাটাগরি খুঁজে পাওয়া যায়নি";
  if (!allowExistingInactive) {
    if (category.isActive === false) return "এই ক্যাটাগরিটি এখন নিষ্ক্রিয় — অন্য ক্যাটাগরি নির্বাচন করুন";
    if ((category._count?.children ?? 0) > 0) return "শেষ স্তরের (লিফ) ক্যাটাগরি নির্বাচন করুন";
  }
  return null;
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
  const category = await prisma.category.findUnique({
    where: { id: d.categoryId },
    include: { _count: { select: { children: true } } },
  });
  const categoryError = validateCategoryForProduct(category);
  if (categoryError) {
    return { errors: { categoryId: [categoryError] } };
  }

  // DB-নિর্ধারিত দৃশ্যমান অ্যাট্রিবিউটের মান যাচাই
  const categoryAttributes = await loadCategoryAttributesForForm(d.categoryId);
  const parsedAttrs = parseAttributeValues(
    categoryAttributes.filter((a) => a.isVisible !== false),
    formData
  );
  if (!parsedAttrs.ok) {
    return { errors: parsedAttrs.errors, message: "ফর্মে ভুল আছে" };
  }

  const slug = await uniqueProductSlug(d.title);
  const imageUrls = d.imageUrls
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);

  const colors = parseList(formData.get("colors"));
  const sizes = parseList(formData.get("sizes"));
  const optionImages = parseOptionImages(formData, { colors, sizes }, imageUrls);

  const sku =
    (typeof d.sku === "string" && d.sku.trim()) ||
    `SKU-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;

  // অ্যাডমিন অটো-অনুমোদন চালু রাখলে প্রোডাক্ট সরাসরি সাইটে দেখাবে
  const panelConfig = await getSellerPanelConfig();

  await prisma.product.create({
    data: {
      title: d.title,
      slug,
      description: d.description,
      price: d.price,
      sku,
      compareAtPrice: typeof d.compareAtPrice === "number" ? d.compareAtPrice : null,
      weight: typeof d.weight === "number" ? d.weight : null,
      status: panelConfig.autoApproveProducts ? "APPROVED" : "PENDING",
      isFlashSale: false,
      flashSalePrice: null,
      categoryId: d.categoryId,
      sellerId: profile.id,
      colors,
      sizes,
      optionImages,
      ...parseExtraProductFields(d),
      inventory: { create: { stock: d.stock } },
      images: { create: imageUrls.map((url, i) => ({ url, position: i })) },
      ...(parsedAttrs.values.length > 0
        ? {
            attributeValues: {
              create: parsedAttrs.values.map((v) => ({
                attributeId: v.attributeId,
                optionId: v.optionId,
                value: v.value,
              })),
            },
          }
        : {}),
    },
  });

  revalidatePath("/seller/products");
  return {
    message: panelConfig.autoApproveProducts
      ? "প্রোডাক্ট যোগ হয়েছে — সাইটে দেখাচ্ছে"
      : "প্রোডাক্ট জমা হয়েছে — অ্যাডমিন অনুমোদনের পর সাইটে দেখাবে",
  };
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
  const category = await prisma.category.findUnique({
    where: { id: d.categoryId },
    include: { _count: { select: { children: true } } },
  });
  // ক্যাটাগরি না বদলালে পুরোনো প্রোডাক্টের নিষ্ক্রিয়/প্যারেন্ট ক্যাটাগরি ছাড়
  const categoryChanged = d.categoryId !== existing.categoryId;
  const categoryError = validateCategoryForProduct(category, !categoryChanged);
  if (categoryError) {
    return { errors: { categoryId: [categoryError] } };
  }

  // DB-নির্ধারিত দৃশ্যমান অ্যাট্রিবিউটের মান যাচাই; লুকানো অ্যাট্রিবিউটের আগের মান অক্ষত থাকবে
  const categoryAttributes = await loadCategoryAttributesForForm(d.categoryId);
  const visibleAttributes = categoryAttributes.filter((a) => a.isVisible !== false);
  const parsedAttrs = parseAttributeValues(visibleAttributes, formData);
  if (!parsedAttrs.ok) {
    return { errors: parsedAttrs.errors, message: "ফর্মে ভুল আছে" };
  }

  const slug = d.title === existing.title ? existing.slug : await uniqueProductSlug(d.title);
  const imageUrls = d.imageUrls
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);

  const colors = parseList(formData.get("colors"));
  const sizes = parseList(formData.get("sizes"));
  const optionImages = parseOptionImages(formData, { colors, sizes }, imageUrls);

  // এডিটের পর আবার অ্যাডমিন অনুমোদন লাগবে; অটো-অনুমোদন চালু থাকলে সরাসরি অনুমোদিত
  const panelConfig = await getSellerPanelConfig();
  const sku =
    (typeof d.sku === "string" && d.sku.trim()) || existing.sku || `SKU-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;

  await prisma.product.update({
    where: { id: productId },
    data: {
      title: d.title,
      slug,
      description: d.description,
      price: d.price,
      sku,
      compareAtPrice: typeof d.compareAtPrice === "number" ? d.compareAtPrice : null,
      weight: typeof d.weight === "number" ? d.weight : null,
      status: panelConfig.autoApproveProducts ? "APPROVED" : "PENDING",
      categoryId: d.categoryId,
      colors,
      sizes,
      optionImages,
      ...parseExtraProductFields(d),
    },
  });

  // অ্যাট্রিবিউট মান: লুকানো অ্যাট্রিবিউটের পুরোনো মান রেখে বাকিগুলো নতুন করে লেখা হয়
  if (prisma.productAttributeValue) {
    const hiddenIds = new Set(
      categoryAttributes.filter((a) => a.isVisible === false).map((a) => a.id)
    );
    const oldValues = await prisma.productAttributeValue.findMany({
      where: { productId },
      select: { attributeId: true, optionId: true, value: true },
    });
    const preserved = oldValues
      .filter((row) => hiddenIds.has(row.attributeId))
      .map((row) => ({
        attributeId: row.attributeId,
        optionId: row.optionId,
        value: row.value,
      }));
    const rows = [...parsedAttrs.values, ...preserved];
    await prisma.productAttributeValue.deleteMany({ where: { productId } });
    if (rows.length > 0) {
      await prisma.productAttributeValue.createMany({
        data: rows.map((row) => ({ productId, ...row })),
      });
    }
  }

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
  return {
    message: panelConfig.autoApproveProducts
      ? "প্রোডাক্ট আপডেট হয়েছে"
      : "প্রোডাক্ট আপডেট হয়েছে — আবার অনুমোদনের অপেক্ষায়",
  };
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

  // অ্যাডমিন নির্ধারিত সর্বনিম্ন উইথড্র সীমা
  const panelConfig = await getSellerPanelConfig();
  if (amount < panelConfig.minWithdrawal) {
    return {
      errors: { amount: [`সর্বনিম্ন ${formatBDT(panelConfig.minWithdrawal)} তুলতে পারবেন`] },
    };
  }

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

// ===== বাল্ক আপলোড — Excel থেকে একসাথে অনেক প্রোডাক্ট =====
export type BulkUploadResult = {
  created: number;
  total: number;
  errors: { row: number; message: string }[];
  message?: string;
};

export async function bulkUploadSellerProducts(
  _prevState: BulkUploadResult | null,
  formData: FormData
): Promise<BulkUploadResult> {
  const { profile } = await requireSeller();

  const file = formData.get("file") as File | null;
  if (!file || file.size === 0) {
    return { created: 0, total: 0, errors: [{ row: 0, message: "ফাইল দিন" }] };
  }

  const buf = Buffer.from(await file.arrayBuffer());
  let workbook: XLSX.WorkBook;
  try {
    workbook = XLSX.read(buf, { type: "buffer" });
  } catch {
    return { created: 0, total: 0, errors: [{ row: 0, message: "ফাইল পড়া যায়নি — Excel/CSV দিন" }] };
  }

  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "" });
  if (!rows.length) {
    return { created: 0, total: 0, errors: [{ row: 0, message: "ফাইলে কোনো ডাটা নেই" }] };
  }

  const categories = await prisma.category.findMany({
    select: { id: true, name: true, slug: true },
  });
  const catByName = new Map(categories.map((c) => [c.name.toLowerCase(), c]));
  const catBySlug = new Map(categories.map((c) => [c.slug.toLowerCase(), c]));

  const panelConfig = await getSellerPanelConfig();
  const errors: { row: number; message: string }[] = [];
  let created = 0;

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const rowNum = i + 2;
    const get = (key: string) => String(row[key] ?? "").trim();

    const title = get("title");
    const description = get("description");
    const categoryRaw = get("category");
    const priceStr = get("price");
    const compareStr = get("compareAtPrice");
    const stockStr = get("stock");
    const skuRaw = get("sku");
    const weightGStr = get("weightG");
    const imagesRaw = get("imageUrls");
    const colorsRaw = get("colors");
    const sizesRaw = get("sizes");

    // validate
    const rowErrors: string[] = [];
    if (title.length < 3) rowErrors.push("প্রোডাক্টের নাম দিন (কমপক্ষে ৩ অক্ষর)");
    if (description.length < 10) rowErrors.push("বিবরণ দিন (কমপক্ষে ১০ অক্ষর)");
    const price = Number(priceStr);
    if (!Number.isFinite(price) || price <= 0) rowErrors.push("সঠিক দাম দিন");
    const stock = Number(stockStr);
    if (!Number.isInteger(stock) || stock < 0) rowErrors.push("স্টক পূর্ণ সংখ্যায় দিন");
    const cat = categoryRaw
      ? catByName.get(categoryRaw.toLowerCase()) ?? catBySlug.get(categoryRaw.toLowerCase())
      : null;
    if (!categoryRaw) rowErrors.push("ক্যাটাগরি দিন");
    else if (!cat) rowErrors.push("ক্যাটাগরি খুঁজে পাওয়া যায়নি");
    const imageUrls = imagesRaw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (imageUrls.length === 0) rowErrors.push("অন্তত একটি ছবির লিংক দিন");
    else if (imageUrls.some((u) => !/^(https?:\/\/|\/(?!\/))/i.test(u)))
      rowErrors.push("ছবির লিংক সঠিক নয়");

    if (rowErrors.length) {
      errors.push({ row: rowNum, message: rowErrors.join("; ") });
      continue;
    }

    const compareAtPrice = compareStr ? Number(compareStr) : null;
    const weightKg = weightGStr ? Number(weightGStr) / 1000 : null;
    const colors = colorsRaw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const sizes = sizesRaw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const sku = skuRaw || `SKU-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;

    try {
      const slug = await (async () => {
        let s = slugify(title);
        if (await prisma.product.findUnique({ where: { slug: s } })) {
          s = `${s}-${crypto.randomUUID().slice(0, 6)}`;
        }
        return s;
      })();

      await prisma.product.create({
        data: {
          title,
          slug,
          description,
          price,
          sku,
          compareAtPrice: compareAtPrice && Number.isFinite(compareAtPrice) ? compareAtPrice : null,
          weight: weightKg && Number.isFinite(weightKg) ? weightKg : null,
          status: panelConfig.autoApproveProducts ? "APPROVED" : "PENDING",
          isFlashSale: false,
          flashSalePrice: null,
          categoryId: cat!.id,
          sellerId: profile.id,
          colors,
          sizes,
          inventory: { create: { stock } },
          images: { create: imageUrls.map((url, idx) => ({ url, position: idx })) },
        },
      });
      created++;
    } catch (e) {
      errors.push({ row: rowNum, message: "সেভ করা যায়নি — " + (e instanceof Error ? e.message : "unknown") });
    }
  }

  revalidatePath("/seller/products");
  return {
    created,
    total: rows.length,
    errors,
    message:
      errors.length === 0
        ? panelConfig.autoApproveProducts
          ? `${created}টি প্রোডাক্ট যোগ হয়েছে — সাইটে দেখাচ্ছে`
          : `${created}টি প্রোডাক্ট জমা হয়েছে — অ্যাডমিন অনুমোদনের পর সাইটে দেখাবে`
        : `${created}টি জমা হয়েছে, ${errors.length}টি লাইনে ভুল`,
  };
}


export type BulkProductRow = {
  row: number;
  title: string;
  category: string;
  brand?: string;
  mrp?: string;
  price: string;
  stock: string;
  sku?: string;
  weightG?: string;
  description: string;
  image1?: string;
  image2?: string;
  variant?: string;
};

export async function bulkCreateProducts(rows: BulkProductRow[]) {
  const { profile } = await requireSeller();

  const categories = await prisma.category.findMany({ select: { id: true, name: true, slug: true } });
  const catByName = new Map(categories.map((c) => [c.name.toLowerCase(), c]));
  const catBySlug = new Map(categories.map((c) => [c.slug.toLowerCase(), c]));

  const panelConfig = await getSellerPanelConfig();
  const existingSkus = new Set(
    (await prisma.product.findMany({ where: { sellerId: profile.id }, select: { sku: true } }))
      .map((p) => p.sku)
      .filter(Boolean) as string[]
  );
  const seenSkus = new Set<string>();

  const errors: { row: number; message: string }[] = [];
  let created = 0;

  for (const r of rows) {
    const rowNum = r.row;
    const title = (r.title || "").trim();
    const description = (r.description || "").trim();
    const categoryRaw = (r.category || "").trim();
    const priceStr = (r.price || "").trim();
    const mrpStr = (r.mrp || "").trim();
    const stockStr = (r.stock || "").trim();
    const skuRaw = (r.sku || "").trim();
    const weightGStr = (r.weightG || "").trim();
    const imageUrls = [r.image1, r.image2].map((s) => (s || "").trim()).filter(Boolean);

    const rowErrors: string[] = [];
    if (!title) rowErrors.push("Product Name খালি");
    const price = Number(priceStr);
    if (!Number.isFinite(price) || price <= 0) rowErrors.push("Selling Price 0 / খালি হইতে পারবো না");
    const mrp = mrpStr ? Number(mrpStr) : null;
    if (mrpStr && !Number.isFinite(mrp as number)) rowErrors.push("MRP সংখ্যায় দিন");
    if (mrp !== null && price > (mrp as number)) rowErrors.push("বেচা দাম MRP এর থেকে বেশি হইতে পারবো না");
    const stock = Number(stockStr);
    if (!Number.isInteger(stock) || stock < 0) rowErrors.push("Stock মাইনাস / খালি হইতে পারবো না");
    if (!categoryRaw) rowErrors.push("Category দিন");
    const cat = categoryRaw ? catByName.get(categoryRaw.toLowerCase()) ?? catBySlug.get(categoryRaw.toLowerCase()) : null;
    if (categoryRaw && !cat) rowErrors.push("Category সাইটে নাই");
    if (!description) rowErrors.push("Description খালি");
    if (weightGStr && !Number.isFinite(Number(weightGStr))) rowErrors.push("Weight সংখ্যায় দিন");

    let sku = skuRaw;
    if (sku) {
      if (existingSkus.has(sku) || seenSkus.has(sku)) {
        rowErrors.push("এই SKU আগেই আছে");
      }
    } else {
      sku = "TB-" + Math.floor(100000 + Math.random() * 900000);
    }

    if (rowErrors.length) {
      errors.push({ row: rowNum, message: rowErrors.join("; ") });
      continue;
    }

    const weightKg = weightGStr ? Number(weightGStr) / 1000 : null;
    const status =
      imageUrls.length === 0
        ? "INACTIVE"
        : panelConfig.autoApproveProducts
          ? "APPROVED"
          : "PENDING";

    try {
      const slugBase = slugify(title);
      let slug = slugBase;
      if (await prisma.product.findUnique({ where: { slug } })) {
        slug = slugBase + "-" + crypto.randomUUID().slice(0, 6);
      }
      await prisma.product.create({
        data: {
          title,
          slug,
          description,
          price,
          sku,
          compareAtPrice: mrp !== null && Number.isFinite(mrp) ? mrp : null,
          weight: weightKg && Number.isFinite(weightKg) ? weightKg : null,
          status,
          isFlashSale: false,
          flashSalePrice: null,
          categoryId: cat!.id,
          sellerId: profile.id,
          colors: [],
          sizes: (r.variant || "").trim() ? [(r.variant || "").trim()] : [],
          inventory: { create: { stock } },
          images: { create: imageUrls.map((url, idx) => ({ url, position: idx })) },
        },
      });
      created++;
      if (sku) seenSkus.add(sku);
    } catch (e) {
      errors.push({ row: rowNum, message: "সেভ করা যায়নি — " + (e instanceof Error ? e.message : "unknown") });
    }
  }

  revalidatePath("/seller/products");
  return { created, total: rows.length, errors };
}

export async function bulkUpdateProducts(ids: string[], patch: { price?: number; stock?: number }) {
  const { profile } = await requireSeller();
  if (patch.price !== undefined && (!Number.isFinite(patch.price) || patch.price <= 0)) {
    return { ok: false, error: "সঠিক দাম দিন" };
  }
  if (patch.stock !== undefined && (!Number.isInteger(patch.stock) || patch.stock < 0)) {
    return { ok: false, error: "স্টক ০ বা তার বেশি পূর্ণ সংখ্যায় দিন" };
  }
  if (!ids.length) return { ok: false, error: "প্রোডাক্ট সিলেক্ট করুন" };
  const products = await prisma.product.findMany({ where: { id: { in: ids }, sellerId: profile.id }, select: { id: true } });
  const allowed = new Set(products.map((p) => p.id));
  for (const id of ids) {
    if (!allowed.has(id)) continue;
    const data: any = {};
    if (patch.price !== undefined) data.price = patch.price;
    if (patch.stock !== undefined) {
      const inv = await prisma.inventory.findFirst({ where: { productId: id } });
      if (inv) await prisma.inventory.update({ where: { id: inv.id }, data: { stock: patch.stock } });
      else await prisma.inventory.create({ data: { productId: id, stock: patch.stock } });
    }
    if (Object.keys(data).length) {
      await prisma.product.update({ where: { id }, data });
    }
  }
  revalidatePath("/seller/products");
  return { ok: true };
}

export async function bulkApplyDiscount(ids: string[], percent: number) {
  const { profile } = await requireSeller();
  if (!Number.isFinite(percent) || percent <= 0 || percent >= 100) {
    return { ok: false, error: "ছাড়ের শতাংশ ১ থেকে ৯৯ এর মধ্যে দিন" };
  }
  if (!ids.length) return { ok: false, error: "প্রোডাক্ট সিলেক্ট করুন" };
  const products = await prisma.product.findMany({ where: { id: { in: ids }, sellerId: profile.id }, select: { id: true, price: true } });
  for (const p of products) {
    const newPrice = Math.round(Number(p.price) * (1 - percent / 100));
    await prisma.product.update({ where: { id: p.id }, data: { price: newPrice } });
  }
  revalidatePath("/seller/products");
  return { ok: true };
}
