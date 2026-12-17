import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";

export function normalizeShopUsername(raw: string | null | undefined) {
  return (raw ?? "").trim().replace(/^@+/, "");
}

// ইউজারনেমে স্পেস নয় — শুধু ইংরেজি অক্ষর, সংখ্যা, ডট, আন্ডারস্কোর ও হাইফেন
export function isValidShopUsername(username: string) {
  return /^[A-Za-z0-9._-]{1,30}$/.test(username);
}

export function randomShopUsername() {
  return `seller_${randomBytes(4).toString("hex")}`;
}

export async function generateUniqueShopUsername() {
  for (let i = 0; i < 20; i++) {
    const candidate = randomShopUsername();
    const existing = await prisma.shop.findUnique({
      where: { username: candidate },
      select: { id: true },
    });
    if (!existing) return candidate;
  }
  return `seller_${randomBytes(8).toString("hex")}`;
}

// পুরোনো শপে ইউজারনেম না থাকলে র‍্যান্ডম ইউজারনেম তৈরি করে সেভ করে
export async function ensureShopUsername(shop: {
  id: string;
  username: string | null;
}) {
  if (shop.username) return shop.username;
  const username = await generateUniqueShopUsername();
  await prisma.shop.update({ where: { id: shop.id }, data: { username } });
  return username;
}
