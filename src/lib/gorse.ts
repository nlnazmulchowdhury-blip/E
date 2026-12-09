// Gorse রিকমেন্ডেশন ইঞ্জিনের ক্লায়েন্ট র‍্যাপার।
// GORSE_ENDPOINT না থাকলে সব ফাংশন no-op হয় এবং হোমপেজ ফলব্যাক (best-rated/newest) দেখায়।
import { Gorse } from "gorsejs";
import { prisma } from "@/lib/prisma";

type GorseClient = Gorse<string>;

let client: GorseClient | null = null;

export function isGorseEnabled(): boolean {
  return Boolean(process.env.GORSE_ENDPOINT);
}

function getClient(): GorseClient | null {
  if (!isGorseEnabled()) return null;
  if (!client) {
    client = new Gorse<string>({
      endpoint: process.env.GORSE_ENDPOINT!,
      secret: process.env.GORSE_SECRET || "",
    });
  }
  return client;
}

export interface GorseProduct {
  id: string;
  title: string;
  slug: string;
  categoryId: string;
  category?: { slug: string } | null;
  createdAt: Date | string;
  price: unknown;
}

export async function syncProductToGorse(product: GorseProduct): Promise<void> {
  const c = getClient();
  if (!c) return;
  try {
    await c.upsertItem({
      ItemId: product.id,
      IsHidden: false,
      Timestamp:
        product.createdAt instanceof Date
          ? product.createdAt.toISOString()
          : new Date(product.createdAt).toISOString(),
      Categories: product.category?.slug ? [product.category.slug] : [],
      Labels: { title: product.title, price: Number(product.price) },
    });
  } catch {
    // Gorse না থাকলে/নেটওয়ার্ক ফেইল হলে নীরবে ব্যর্থ — সাইট চলতে থাকবে
  }
}

export async function syncUserToGorse(userId: string): Promise<void> {
  const c = getClient();
  if (!c) return;
  try {
    await c.insertUser({ UserId: userId });
  } catch {
    /* ignore */
  }
}

export async function recordFeedback(
  userId: string,
  productId: string,
  type: string,
  value = 1
): Promise<void> {
  const c = getClient();
  if (!c) return;
  try {
    await c.insertFeedbacks([
      {
        FeedbackType: type,
        UserId: userId,
        ItemId: productId,
        Value: value,
        Timestamp: new Date().toISOString(),
      },
    ]);
  } catch {
    /* ignore */
  }
}

export async function getRecommendedProductIds(
  userId: string,
  n = 10
): Promise<string[]> {
  const c = getClient();
  if (!c) return [];
  try {
    const res = await c.getRecommend({ userId, cursorOptions: { n } });
    return Array.isArray(res) ? (res as string[]) : [];
  } catch {
    return [];
  }
}

export async function getLatestProductIds(n = 10): Promise<string[]> {
  const c = getClient();
  if (!c) return [];
  try {
    const res = await c.getLatest({ cursorOptions: { n } });
    if (!Array.isArray(res)) return [];
    return res
      .map((r: { Id?: string; id?: string }) => r.Id ?? r.id ?? "")
      .filter(Boolean);
  } catch {
    return [];
  }
}

export async function syncAllProductsToGorse(): Promise<number> {
  const c = getClient();
  if (!c) return 0;
  const products = await prisma.product.findMany({
    where: { status: "APPROVED", deletedAt: null },
    include: { category: true },
  });
  try {
    await c.upsertItems(
      products.map((p) => ({
        ItemId: p.id,
        IsHidden: false,
        Timestamp: p.createdAt.toISOString(),
        Categories: [p.category.slug],
        Labels: { title: p.title, price: Number(p.price) },
      }))
    );
    return products.length;
  } catch {
    return 0;
  }
}
