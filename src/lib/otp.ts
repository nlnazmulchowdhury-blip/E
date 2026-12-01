import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

// রেজিস্ট্রেশনের OTP ড্রাফট — আলাদা টেবিল না বানিয়ে বিদ্যমান key-value
// SiteSetting-এ রাখা হচ্ছে, যাতে প্রোডাকশন ডাটাবেজে মাইগ্রেশন ছাড়াই কাজ করে।
// এন্ট্রি ১০ মিনিট পর মেয়াদোত্তীর্ণ, ভুল চেষ্টা ৫ বার হলে লক।
export const OTP_TTL_MS = 10 * 60 * 1000;
export const OTP_RESEND_COOLDOWN_SECONDS = 45;
export const OTP_MAX_ATTEMPTS = 5;

const KEY_PREFIX = "otp.registration.";

export type RegistrationOtpRecord = {
  name: string;
  email: string;
  phone: string | null;
  // পাসওয়ার্ড ধাপ ৩-এ সেট হয় — তাই ধাপ ১-এর রেকর্ডে থাকে না
  passwordHash?: string;
  // OTP সফলভাবে যাচাই হলে সেট হয়; পাসওয়ার্ড ধাপ এই চিহ্ন ছাড়া চলবে না
  verifiedAt?: string;
  otpSalt: string;
  otpHash: string;
  expiresAt: string;
  sentAt: string;
  attempts: number;
  // কোডটি কে বানিয়েছে: `supabase` হলে কোড আমাদের নয়, যাচাইও Supabase-এ হয়
  otpVia?: "resend" | "supabase";
};

const encoder = new TextEncoder();

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function keyFor(email: string) {
  return `${KEY_PREFIX}${normalizeEmail(email)}`;
}

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(value));
  return toBase64(new Uint8Array(digest));
}

/** ০০০০০০–৯৯৯৯৯৯ এর মধ্যে ৬ সংখ্যার কোড */
export function generateOtp(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(4));
  const value =
    ((bytes[0] << 24) >>> 0) + (bytes[1] << 16) + (bytes[2] << 8) + bytes[3];
  return String(value % 1_000_000).padStart(6, "0");
}

export function newOtpSalt(): string {
  return toBase64(crypto.getRandomValues(new Uint8Array(16)));
}

export async function hashOtp(code: string, salt: string): Promise<string> {
  return sha256(`${salt}:${code}`);
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function readRegistrationOtp(
  email: string
): Promise<RegistrationOtpRecord | null> {
  const row = await prisma.siteSetting.findUnique({ where: { key: keyFor(email) } });
  if (!row) return null;
  const record = row.value as unknown as RegistrationOtpRecord;
  return record && typeof record.otpHash === "string" ? record : null;
}

export async function writeRegistrationOtp(record: RegistrationOtpRecord): Promise<void> {
  const key = keyFor(record.email);
  const value = record as unknown as Prisma.InputJsonValue;
  await prisma.siteSetting.upsert({
    where: { key },
    create: { key, value },
    update: { value },
  });
}

export async function clearRegistrationOtp(email: string): Promise<void> {
  await prisma.siteSetting.deleteMany({ where: { key: keyFor(email) } });
}

export type OtpCheckResult =
  | { ok: true; record: RegistrationOtpRecord }
  | { ok: false; reason: "missing" | "expired" | "locked" | "mismatch" };

export async function consumeRegistrationOtp(
  email: string,
  code: string,
  // বাইরের প্রোভাইডার (Supabase) কোড যাচাই করলে এখানে ওই ভেরিফায়ার পাস হয়
  verifyCode?: (record: RegistrationOtpRecord, code: string) => Promise<boolean>
): Promise<OtpCheckResult> {
  const record = await readRegistrationOtp(email);
  if (!record) return { ok: false, reason: "missing" };
  if (record.attempts >= OTP_MAX_ATTEMPTS) return { ok: false, reason: "locked" };
  if (new Date(record.expiresAt).getTime() < Date.now()) return { ok: false, reason: "expired" };

  const matched = verifyCode
    ? await verifyCode(record, code)
    : constantTimeEqual(await hashOtp(code, record.otpSalt), record.otpHash);
  if (!matched) {
    await writeRegistrationOtp({ ...record, attempts: record.attempts + 1 });
    return { ok: false, reason: "mismatch" };
  }

  return { ok: true, record };
}
