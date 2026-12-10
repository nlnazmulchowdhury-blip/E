import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { OTP_MAX_ATTEMPTS, OTP_RESEND_COOLDOWN_SECONDS, OTP_TTL_MS, hashOtp, newOtpSalt } from "@/lib/otp";

// সেলারের পেমেন্ট নম্বর (বিকাশ/নগদ/রকেট/উপায়) যাচাইয়ের OTP।
// রেজিস্ট্রেশনের মতোই আলাদা টেবিল ছাড়া SiteSetting-এ JSON রাখা হয়,
// যাতে প্রোডাকশন ডাটাবেজে মাইগ্রেশন ছাড়াই কাজ করে।
export const PAYMENT_METHODS = ["BKASH", "NAGAD", "ROCKET", "UPAY"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

type PendingRecord = {
  number: string;
  salt: string;
  hash: string;
  sentAt: string;
  expiresAt: string;
  attempts: number;
};

type VerifiedRecord = { number: string; at: string };

type Store = {
  pending?: Partial<Record<PaymentMethod, PendingRecord>>;
  verified?: Partial<Record<PaymentMethod, VerifiedRecord>>;
  // আগে যাচাই করা নম্বরগুলোর তালিকা (নতুন আগে) — সেভ লিস্টে দেখানো হয়
  history?: Partial<Record<PaymentMethod, VerifiedRecord[]>>;
};

/** প্রতিটি মেথডে সর্বোচ্চ কতগুলো নম্বর সেভ থাকে (একটি চালু + একটি পুরোনো) */
export const PAYMENT_HISTORY_LIMIT = 2;

function keyFor(sellerProfileId: string) {
  return `seller.payment-otp.${sellerProfileId}`;
}

async function readStore(sellerProfileId: string): Promise<Store> {
  const row = await prisma.siteSetting.findUnique({ where: { key: keyFor(sellerProfileId) } });
  return (row?.value as unknown as Store) ?? {};
}

async function writeStore(sellerProfileId: string, store: Store): Promise<void> {
  const key = keyFor(sellerProfileId);
  const value = store as unknown as Prisma.InputJsonValue;
  await prisma.siteSetting.upsert({
    where: { key },
    create: { key, value },
    update: { value },
  });
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** সেভ করা নম্বরগুলোর মধ্যে কোনগুলো যাচাই হয়েছে (method → number) */
export async function readVerifiedNumbers(
  sellerProfileId: string
): Promise<Partial<Record<PaymentMethod, string>>> {
  const store = await readStore(sellerProfileId);
  const out: Partial<Record<PaymentMethod, string>> = {};
  for (const method of PAYMENT_METHODS) {
    const record = store.verified?.[method];
    if (record?.number) out[method] = record.number;
  }
  return out;
}

/** প্রতিটি মেথডে আগে যাচাই করা নম্বরের তালিকা (নতুন সবার আগে) */
export async function readVerifiedHistory(
  sellerProfileId: string
): Promise<Partial<Record<PaymentMethod, string[]>>> {
  const store = await readStore(sellerProfileId);
  const out: Partial<Record<PaymentMethod, string[]>> = {};
  for (const method of PAYMENT_METHODS) {
    const numbers = (store.history?.[method] ?? []).map((record) => record.number).filter(Boolean);
    const latest = store.verified?.[method]?.number;
    if (latest && !numbers.includes(latest)) numbers.unshift(latest);
    if (numbers.length > 0) out[method] = numbers.slice(0, PAYMENT_HISTORY_LIMIT);
  }
  return out;
}

/** ফোনের OTP স্ক্রিনের মতো ৪ সংখ্যার কোড (১০০০–৯৯৯৯) */
export const PAYMENT_OTP_LENGTH = 4;

function generatePaymentOtp(): string {
  const [value] = crypto.getRandomValues(new Uint32Array(1));
  return String(1000 + (value % 9000));
}

export type CreateOtpResult =
  | { ok: true; code: string }
  | { ok: false; reason: "cooldown"; cooldownSeconds: number };

export async function createPaymentOtp(
  sellerProfileId: string,
  method: PaymentMethod,
  number: string
): Promise<CreateOtpResult> {
  const store = await readStore(sellerProfileId);
  const previous = store.pending?.[method];
  if (previous) {
    const waited = Date.now() - new Date(previous.sentAt).getTime();
    const cooldown = OTP_RESEND_COOLDOWN_SECONDS * 1000;
    if (waited < cooldown) {
      return { ok: false, reason: "cooldown", cooldownSeconds: Math.ceil((cooldown - waited) / 1000) };
    }
  }

  const code = generatePaymentOtp();
  const salt = newOtpSalt();
  const now = Date.now();
  const record: PendingRecord = {
    number,
    salt,
    hash: await hashOtp(code, salt),
    sentAt: new Date(now).toISOString(),
    expiresAt: new Date(now + OTP_TTL_MS).toISOString(),
    attempts: 0,
  };
  await writeStore(sellerProfileId, {
    ...store,
    pending: { ...store.pending, [method]: record },
  });
  return { ok: true, code };
}

export async function clearPaymentOtp(
  sellerProfileId: string,
  method: PaymentMethod
): Promise<void> {
  const store = await readStore(sellerProfileId);
  if (!store.pending?.[method]) return;
  const pending = { ...store.pending };
  delete pending[method];
  await writeStore(sellerProfileId, { ...store, pending });
}

export type ConsumeOtpResult =
  | { ok: true }
  | { ok: false; reason: "missing" | "expired" | "locked" | "mismatch" | "number-changed" };

export async function consumePaymentOtp(
  sellerProfileId: string,
  method: PaymentMethod,
  number: string,
  code: string
): Promise<ConsumeOtpResult> {
  const store = await readStore(sellerProfileId);
  const record = store.pending?.[method];
  if (!record) return { ok: false, reason: "missing" };
  if (record.number !== number) return { ok: false, reason: "number-changed" };
  if (record.attempts >= OTP_MAX_ATTEMPTS) return { ok: false, reason: "locked" };
  if (new Date(record.expiresAt).getTime() < Date.now()) return { ok: false, reason: "expired" };

  const matched = constantTimeEqual(await hashOtp(code, record.salt), record.hash);
  if (!matched) {
    await writeStore(sellerProfileId, {
      ...store,
      pending: { ...store.pending, [method]: { ...record, attempts: record.attempts + 1 } },
    });
    return { ok: false, reason: "mismatch" };
  }

  const pending = { ...store.pending };
  delete pending[method];
  const at = new Date().toISOString();
  // সেভ লিস্টের জন্য নম্বরটি তালিকার শুরুতে রাখা হয়, পুরোনো ডুপ্লিকেট বাদ
  const history = [
    { number, at },
    ...(store.history?.[method] ?? []).filter((record) => record.number !== number),
  ].slice(0, PAYMENT_HISTORY_LIMIT);
  await writeStore(sellerProfileId, {
    ...store,
    pending,
    verified: { ...store.verified, [method]: { number, at } },
    history: { ...store.history, [method]: history },
  });
  return { ok: true };
}

// এডিট করা নম্বর সেভ করা হয় কিন্তু যাচাই (verified) হিসেবে নয় — OTP মিললে
// তবেই যাচাই হিসেবে সেটি ওই মেথডের চালু নম্বর হয়ে ওঠে।
export async function replaceSavedNumber(
  sellerProfileId: string,
  method: PaymentMethod,
  oldNumber: string,
  newNumber: string
): Promise<void> {
  const store = await readStore(sellerProfileId);
  const at = new Date().toISOString();
  const history = (store.history?.[method] ?? []).map((record) =>
    record.number === oldNumber ? { number: newNumber, at } : record
  );
  const verified = { ...store.verified };
  if (verified[method]?.number === oldNumber) delete verified[method];
  await writeStore(sellerProfileId, {
    ...store,
    verified,
    history: { ...store.history, [method]: history },
  });
}

// একটি সেভ করা নম্বর মুছলে তালিকা থেকে সরিয়ে দেওয়া হয় — সেটাই চালু নম্বর হলে
// যাচাইয়ের নিশ্চানাও মুছে যায়। চালু নম্বর অন্য একটি সেভ নম্বর হলে তালিকায়
// থাকলে স্বয়ংক্রিয়ভাবে সেটিই যাচাই করা নম্বর হয়ে ওঠে।
export async function removeSavedNumber(
  sellerProfileId: string,
  method: PaymentMethod,
  number: string
): Promise<void> {
  const store = await readStore(sellerProfileId);
  const history = (store.history?.[method] ?? []).filter(
    (record) => record.number !== number
  );
  const verified = { ...store.verified };
  if (verified[method]?.number === number) {
    const next = history[0];
    if (next) verified[method] = next;
    else delete verified[method];
  }
  await writeStore(sellerProfileId, {
    ...store,
    verified,
    history: { ...store.history, [method]: history },
  });
}
