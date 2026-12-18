"use server";

import { AuthError } from "next-auth";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/password";
import {
  adminRequestSchema,
  loginSchema,
  registerPasswordSchema,
  registerStartSchema,
} from "@/lib/validation";
import { auth, signIn } from "@/auth";
import { getClientIp, getClientUserAgent } from "@/lib/client-ip";
import {
  OTP_RESEND_COOLDOWN_SECONDS,
  OTP_TTL_MS,
  clearRegistrationOtp,
  consumeRegistrationOtp,
  generateOtp,
  hashOtp,
  newOtpSalt,
  normalizeEmail,
  readRegistrationOtp,
  writeRegistrationOtp,
  type RegistrationOtpRecord,
} from "@/lib/otp";
import { otpEmailProvider, sendRegistrationOtpEmail } from "@/lib/mail";
import { verifySupabaseOtpEmail } from "@/lib/supabase-auth";
import { checkRateLimit } from "@/lib/rate-limit";

// Supabase নিজেই প্রতি ইউজারে ৬০ সেকেন্ডে একবার নতুন OTP দেয়
const SUPABASE_RESEND_COOLDOWN_SECONDS = 60;

function cooldownFor(via?: "resend" | "supabase"): number {
  return via === "supabase" ? SUPABASE_RESEND_COOLDOWN_SECONDS : OTP_RESEND_COOLDOWN_SECONDS;
}

/** প্রোভাইডার কেন ব্যর্থ হলো — ইমেইল সীমার মতো কারণগুলো স্পষ্ট করে বলা হয় */
function mailFailureMessage(result: { code?: string; status?: number }): string {
  if (result.code === "email_address_not_authorized") {
    return "Supabase-এর ডিফল্ট ইমেইল সার্ভিস শুধু প্রজেক্ট টিমের ইমেইলে পাঠায় — Supabase-এ SMTP কনফিগার করুন";
  }
  if (result.code === "over_email_send_rate_limit" || result.status === 429) {
    return "এই মুহূর্তে ইমেইল পাঠানোর সীমা শেষ (ঘণ্টায় ২টি) — Supabase-এ SMTP যোগ করলে সীমা বাড়বে";
  }
  return "ভেরিফিকেশন কোড পাঠানো যায়নি, আবার চেষ্টা করুন";
}

/** 01XXXXXXXXX বা +8801XXXXXXXXX → 01XXXXXXXXX, নাহলে null */
function normalizePhone(input: string): string | null {
  const local = input.replace(/[\s()-]/g, "").replace(/^\+?880/, "0");
  return /^01\d{9}$/.test(local) ? local : null;
}

export type AuthState = {
  errors?: Record<string, string[]>;
  message?: string;
  // রেজিস্ট্রেশনের ধাপ: ২ = OTP যাচাই, ৩ = পাসওয়ার্ড
  step?: "verify" | "password";
  email?: string;
  cooldownSeconds?: number;
  // মেইল সার্ভিস কনফিগার না থাকলে কোড স্ক্রিনে দেখানো হয় (ডেভ ও প্রোডাকশন)
  devCode?: string;
};

// ধাপ ১ — নাম + ইমেইল/মোবাইল নিয়ে OTP তৈরি ও পাঠানো (এখনো ইউজার তৈরি হয় না)
export async function requestRegistrationOtp(
  _prevState: AuthState,
  formData: FormData
): Promise<AuthState> {
  const parsed = registerStartSchema.safeParse({
    name: formData.get("name"),
    identifier: formData.get("identifier"),
  });

  if (!parsed.success) {
    return {
      errors: parsed.error.flatten().fieldErrors,
      message: "ফর্মে ভুল আছে, ঠিক করে আবার চেষ্টা করুন",
    };
  }

  const { name } = parsed.data;
  const identifier = parsed.data.identifier;

  const rl = await checkRateLimit(`reg-otp:${identifier}`, 5, 60 * 60 * 1000);
  if (!rl.ok) {
    return { message: "অনেক বেশি রিকোয়েস্ট — কিছুক্ষণ পরে আবার চেষ্টা করুন" };
  }

  // একই ঘরে ইমেইল বা মোবাইল — যেটা দেওয়া হয়েছে সেটাই ধরা হয়
  const email = identifier.includes("@") ? normalizeEmail(identifier) : null;
  if (!email) {
    const phone = normalizePhone(identifier);
    if (!phone) {
      return { errors: { identifier: ["সঠিক ইমেইল বা মোবাইল নম্বর দিন"] } };
    }
    // ফোনে কোড পাঠাতে SMS গেটওয়ে লাগে, যা এখনো কনফিগার করা নেই
    return {
      errors: {
        identifier: ["ফোনে ভেরিফিকেশন কোড পাঠানো এখনো চালু হয়নি — ইমেইল দিয়ে নিবন্ধন করুন"],
      },
    };
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    return { errors: { identifier: ["সঠিক ইমেইল দিন"] } };
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return { errors: { identifier: ["এই ইমেইলে আগে থেকেই অ্যাকাউন্ট আছে"] } };
  }

  // বারবার কোড চাওয়া আটকাতে cooldown — পুরোনো কোডই বৈধ থাকে
  const previous = await readRegistrationOtp(email);
  if (previous) {
    const waited = Date.now() - new Date(previous.sentAt).getTime();
    const previousCooldown = cooldownFor(previous.otpVia) * 1000;
    if (waited < previousCooldown) {
      return {
        step: "verify",
        email,
        cooldownSeconds: Math.ceil((previousCooldown - waited) / 1000),
        message: "কোড আগেই পাঠানো হয়েছে — কিছুক্ষণ পরে আবার পাঠাতে পারবেন",
      };
    }
  }

  const provider = otpEmailProvider();
  const code = generateOtp();
  const salt = newOtpSalt();
  const now = Date.now();
  const record: RegistrationOtpRecord = {
    name,
    email,
    phone: null,
    otpSalt: salt,
    otpHash: await hashOtp(code, salt),
    sentAt: new Date(now).toISOString(),
    expiresAt: new Date(now + OTP_TTL_MS).toISOString(),
    attempts: 0,
    otpVia: provider ?? undefined,
  };
  await writeRegistrationOtp(record);

  const mail = await sendRegistrationOtpEmail({ to: email, name, code });
  if (!mail.ok) {
    // RESEND_API_KEY না থাকলে মেইলযোগ্যতা যাচাই করা সম্ভব নয় — রেজিস্ট্রেশন আটকে
    // না রেখে কোডটি স্ক্রিনেই দেখাই, যাতে অ্যাকাউন্ট খোলা চালু থাকে।
    if (mail.reason === "not-configured") {
      console.info(`[otp] ${email} → ${code}`);
      return {
        step: "verify",
        email,
        cooldownSeconds: cooldownFor(provider ?? undefined),
        devCode: code,
        errors: { identifier: ["ইমেইল সার্ভিস এখনো চালু হয়নি — কোডটি স্ক্রিনে দেখানো হচ্ছে"] },
      };
    }
    // Supabase নিজের কোড পাঠায়, তাই প্রোভাইডার ব্যর্থ হলে স্ক্রিনে দেখানোর কোড আমাদের নেই
    console.error(`[otp] send failed → ${email}: ${mail.status ?? ""} ${mail.code ?? ""} ${mail.detail ?? ""}`);
    await clearRegistrationOtp(email);
    return { message: mailFailureMessage(mail) };
  }

  return {
    step: "verify",
    email,
    cooldownSeconds: cooldownFor(provider ?? undefined),
  };
}

// ধাপ ২ — কোড মিললে OTP রেকর্ডে "যাচাই হয়েছে" চিহ্ন বসে; ইউজার তখনো তৈরি হয় না
const OTP_ERROR_MESSAGES: Record<string, string> = {
  missing: "কোডের মেয়াদ শেষ — ফর্মটি আবার পূরণ করুন",
  expired: "কোডের মেয়াদ শেষ — ফর্মটি আবার পূরণ করুন",
  locked: "অনেকবার ভুল হয়েছে — ফর্মটি আবার পূরণ করুন",
  mismatch: "কোডটি সঠিক নয় — আবার চেষ্টা করুন",
};

export async function verifyRegistrationOtp(
  _prevState: AuthState,
  formData: FormData
): Promise<AuthState> {
  const email = normalizeEmail(String(formData.get("email") ?? ""));
  const code = String(formData.get("code") ?? "").replace(/\D/g, "");

  if (!email) return { message: "সেশন শেষ — ফর্মটি আবার পূরণ করুন" };
  if (code.length !== 6) return { step: "verify", email, message: "৬ সংখ্যার কোডটি দিন" };

  // Supabase-এর পাঠানো কোড হলে যাচাইও সেখানেই হবে
  const pending = await readRegistrationOtp(email);
  const result = await consumeRegistrationOtp(
    email,
    code,
    pending?.otpVia === "supabase"
      ? async (_record: RegistrationOtpRecord, token: string) =>
          (await verifySupabaseOtpEmail(email, token)).ok
      : undefined
  );
  if (!result.ok) {
    return { step: "verify", email, message: OTP_ERROR_MESSAGES[result.reason] };
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    await clearRegistrationOtp(email);
    return { errors: { identifier: ["এই ইমেইলে আগে থেকেই অ্যাকাউন্ট আছে"] } };
  }

  await writeRegistrationOtp({ ...result.record, verifiedAt: new Date().toISOString() });
  return { step: "password", email };
}

// ধাপ ৩ — যাচাই করা ইমেইলের জন্য পাসওয়ার্ড সেট করে ইউজার তৈরি
export async function completeRegistration(
  _prevState: AuthState,
  formData: FormData
): Promise<AuthState> {
  const email = normalizeEmail(String(formData.get("email") ?? ""));
  if (!email) return { message: "সেশন শেষ — ফর্মটি আবার পূরণ করুন" };

  const parsed = registerPasswordSchema.safeParse({
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });
  if (!parsed.success) {
    return {
      step: "password",
      email,
      errors: parsed.error.flatten().fieldErrors,
      message: "ফর্মে ভুল আছে, ঠিক করে আবার চেষ্টা করুন",
    };
  }

  const record = await readRegistrationOtp(email);
  if (!record?.verifiedAt) {
    return { message: "ভেরিফিকেশন সম্পন্ন হয়নি — ফর্মটি আবার পূরণ করুন" };
  }
  if (Date.now() - new Date(record.verifiedAt).getTime() > OTP_TTL_MS) {
    await clearRegistrationOtp(email);
    return { message: "যাচাইয়ের সময় শেষ — ফর্মটি আবার পূরণ করুন" };
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    await clearRegistrationOtp(email);
    return { message: "এই ইমেইলে আগে থেকেই অ্যাকাউন্ট আছে" };
  }

  const created = await prisma.user.create({
    data: {
      name: record.name,
      email,
      phone: record.phone,
      password: await hashPassword(parsed.data.password),
    },
  });
  // রেজিস্ট্রেশনের সময় IP/ডিভাইস সংরক্ষণ
  try {
    const ip = await getClientIp();
    const ua = await getClientUserAgent();
    await (prisma as any).customerDevice?.create?.({
      data: { userId: created.id, ipAddress: ip, userAgent: ua, deviceInfo: ua, lastSeenAt: new Date() },
    });
    await (prisma as any).customerActivity?.create?.({
      data: { userId: created.id, type: "REGISTER", ipAddress: ip, deviceInfo: ua },
    });
  } catch {}
  await clearRegistrationOtp(email);

  redirect("/login?registered=1");
}

// ভেরিফাই স্ক্রিন থেকে নতুন কোড চাওয়া
export async function resendRegistrationOtp(emailInput: string): Promise<AuthState> {
  const email = normalizeEmail(emailInput);
  const record = await readRegistrationOtp(email);
  if (!record) {
    return { message: "কোডের মেয়াদ শেষ — ফর্মটি আবার পূরণ করুন" };
  }

  const waited = Date.now() - new Date(record.sentAt).getTime();
  const remaining = Math.ceil((cooldownFor(record.otpVia) * 1000 - waited) / 1000);
  if (remaining > 0) {
    return { message: `আর ${remaining} সেকেন্ড পরে আবার পাঠানো যাবে`, cooldownSeconds: remaining };
  }

  const code = generateOtp();
  const salt = newOtpSalt();
  const now = Date.now();
  await writeRegistrationOtp({
    ...record,
    otpSalt: salt,
    otpHash: await hashOtp(code, salt),
    attempts: 0,
    sentAt: new Date(now).toISOString(),
    expiresAt: new Date(now + OTP_TTL_MS).toISOString(),
  });

  const mail = await sendRegistrationOtpEmail({ to: email, name: record.name, code });
  if (!mail.ok) {
    if (mail.reason === "not-configured") {
      console.info(`[otp] resend ${email} → ${code}`);
      return {
        message: "ইমেইল সার্ভিস এখনো চালু হয়নি — নতুন কোডটি স্ক্রিনে দেখানো হচ্ছে",
        cooldownSeconds: cooldownFor(record.otpVia),
        devCode: code,
      };
    }
    console.error(`[otp] resend failed → ${email}: ${mail.status ?? ""} ${mail.code ?? ""} ${mail.detail ?? ""}`);
    return { message: mailFailureMessage(mail) };
  }

  return { message: "নতুন কোড পাঠানো হয়েছে", cooldownSeconds: cooldownFor(record.otpVia) };
}

export async function loginAction(
  _prevState: AuthState,
  formData: FormData
): Promise<AuthState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return {
      errors: parsed.error.flatten().fieldErrors,
      message: "ফর্মে ভুল আছে, ঠিক করে আবার চেষ্টা করুন",
    };
  }

  // রেজিস্ট্রেশনে ইমেইল ছোট হাতের অক্ষরে সংরক্ষিত হয়, তাই লগইনেও একইভাবে
  // নরমালাইজ করি — নাহলে বড় হাতের অক্ষরে টাইপ করা ইমেইলে মিলবে না।
  const email = parsed.data.email.trim().toLowerCase();

  const rl = await checkRateLimit(`login:${email}`, 5, 15 * 60 * 1000);
  if (!rl.ok) {
    return { message: "অনেক বেশি লগইন চেষ্টা — কিছুক্ষণ পরে আবার চেষ্টা করুন" };
  }

  const user = await prisma.user.findUnique({ where: { email } });
  if (user?.status === "SUSPENDED") {
    const latestBlock = await (prisma as any).customerBlockHistory?.findFirst?.({
      where: { userId: user.id, action: "BLOCK" },
      orderBy: { createdAt: "desc" },
    });
    const expired =
      latestBlock?.blockType === "TEMPORARY" &&
      !!latestBlock.expiresAt &&
      latestBlock.expiresAt < new Date();
    if (expired) {
      await prisma.user.update({ where: { id: user.id }, data: { status: "ACTIVE" } });
      await prisma.customerBlockHistory.create({
        data: { userId: user.id, adminId: user.id, action: "UNBLOCK", reason: "Temporary block expired" },
      });
    } else {
      return { message: "আপনার অ্যাকাউন্ট স্থগিত করা হয়েছে — সাপোর্টে যোগাযোগ করুন" };
    }
  }
  if (user) {
    await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } }).catch(() => {});
    // IP/ডিভাইস সংরক্ষণ — সকল ইউজারের জন্য
    try {
      const ip = await getClientIp();
      const ua = await getClientUserAgent();
      const existing = await (prisma as any).customerDevice?.findFirst?.({
        where: { userId: user.id, userAgent: ua ?? undefined },
      });
      if (existing) {
        await (prisma as any).customerDevice?.update?.({
          where: { id: existing.id },
          data: { ipAddress: ip ?? existing.ipAddress, lastSeenAt: new Date(), deviceInfo: ua ?? existing.deviceInfo },
        });
      } else {
        await (prisma as any).customerDevice?.create?.({
          data: { userId: user.id, ipAddress: ip, userAgent: ua, deviceInfo: ua, lastSeenAt: new Date() },
        });
      }
      await (prisma as any).customerActivity?.create?.({
        data: { userId: user.id, type: "LOGIN", ipAddress: ip, deviceInfo: ua },
      });
    } catch {}
  }

  // callbackUrl শুধুমাত্র অভ্যন্তরীণ পথ হলে গ্রহণ — ওপেন রিডাইরেক্ট এড়াতে
  const rawCallback = String(formData.get("callbackUrl") ?? "").trim();
  const safeCallback =
    rawCallback.startsWith("/") && !rawCallback.startsWith("//") ? rawCallback : "";

  const defaultRedirect =
    user?.role === "ADMIN" ? "/admin" : user?.role === "SELLER" ? "/seller" : "/";
  const redirectTo = safeCallback || defaultRedirect;

  try {
    await signIn("credentials", {
      email,
      password: parsed.data.password,
      redirectTo,
    });
  } catch (error) {
    // signIn সফল হলে রিডাইরেক্ট ছোঁড়ে; NEXT_REDIRECT পুনরায় না ছুঁড়লে
    // অ্যাকশন কলার সেটি ধরে পেজে ত্রুটি দেখায় — এখানে re-throw জরুরি।
    if ((error as { digest?: string })?.digest?.startsWith("NEXT_REDIRECT")) throw error;
    if (error instanceof AuthError && error.type === "CredentialsSignin") {
      return { message: "ইমেইল বা পাসওয়ার্ড সঠিক নয়" };
    }
    throw error;
  }
  return {};
}

export async function requestAdminRole(
  _prevState: AuthState,
  formData: FormData
): Promise<AuthState> {
  const session = await auth();
  if (!session?.user?.id) redirect("/login?callbackUrl=/become-admin");
  if (session.user.role === "ADMIN") {
    return { errors: { form: ["আপনি ইতিমধ্যে অ্যাডমিন"] } };
  }

  const parsed = adminRequestSchema.safeParse({ reason: formData.get("reason") });
  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors };
  }

  // প্রতি ইউজারের একটিই রিকোয়েস্ট থাকে — নতুন রিকোয়েস্টে আগেরটা রিসেট হয়
  await prisma.adminRequest.upsert({
    where: { userId: session.user.id },
    create: { userId: session.user.id, reason: parsed.data.reason },
    update: {
      reason: parsed.data.reason,
      status: "PENDING",
      createdAt: new Date(),
      reviewedAt: null,
      reviewedById: null,
    },
  });

  revalidatePath("/become-admin");
  return { message: "অনুরোধ পাঠানো হয়েছে — অ্যাডমিন রিভিউ করবে" };
}
