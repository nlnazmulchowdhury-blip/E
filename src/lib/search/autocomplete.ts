import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { cached } from "@/lib/cache";

export type SuggestProduct = {
  id: string;
  slug: string;
  title: string;
  price: number;
  imageUrl: string | null;
};

export type SuggestCategory = { id: string; name: string; slug: string };

export type SuggestQuery = { query: string; count: number };
export type SuggestShop = {
  id: string;
  name: string;
  username: string | null;
  slug: string;
  logoUrl: string | null;
};

export type SearchSuggestions = {
  products: SuggestProduct[];
  categories: SuggestCategory[];
  queries: SuggestQuery[];
  shops: SuggestShop[];
};

// এখনো কোনো সার্চ লগ না থাকলে (নতুন ইনস্টল) এই তালিকা দেখানো হয়,
// যাতে ড্রপডাউন কখনো খালি না লাগে।
const FALLBACK_POPULAR = [
  "স্মার্টফোন",
  "হেডফোন",
  "শাড়ি",
  "পাঞ্জাবি",
  "ঘড়ি",
  "ব্যাগ",
];

const SUGGEST_CACHE_TTL = 20_000;

/** কুয়েরি ছোট, এক লাইনে, নির্দিষ্ট দৈর্ঘ্যে সীমাবদ্ধ — DB কুয়েরি ও লগ দুটোতেই ব্যবহৃত হয় */
export function normalizeSuggestQuery(raw: string): string {
  return raw.trim().replace(/\s+/g, " ").slice(0, 60);
}

async function loadSuggestions(
  term: string,
  limit: number
): Promise<SearchSuggestions> {
  const shopTerm = term.startsWith("@") ? term.slice(1).trim() : "";
  const [productRows, categoryRows, popularRows, shopRows] = await Promise.all([
    prisma.product.findMany({
      where: {
        status: "APPROVED",
        deletedAt: null,
        ...(term ? { title: { contains: term, mode: "insensitive" as const } } : {}),
      },
      select: {
        id: true,
        slug: true,
        title: true,
        price: true,
        images: { select: { url: true }, orderBy: { position: "asc" }, take: 1 },
      },
      orderBy: [{ ratingAvg: "desc" }, { createdAt: "desc" }],
      // ফাঁকা কুয়েরিতে (শুধু ফোকাসে) সর্বোচ্চ রেটেড প্রোডাক্ট দেখানোর দরকার নেই
      take: term ? limit : 0,
    }),
    prisma.category.findMany({
      where: term ? { name: { contains: term, mode: "insensitive" as const } } : {},
      select: { id: true, name: true, slug: true },
      orderBy: { sortOrder: "asc" },
      take: 3,
    }),
    prisma.$queryRaw<{ query: string; count: number }[]>(Prisma.sql`
      SELECT "query", COUNT(*)::int AS "count"
      FROM "SearchQueryLog"
      WHERE "createdAt" > NOW() - INTERVAL '30 days'
        ${term ? Prisma.sql`AND "query" ILIKE ${`%${term}%`}` : Prisma.empty}
      GROUP BY "query"
      ORDER BY "count" DESC, MAX("createdAt") DESC
      LIMIT ${Math.max(3, limit)}
    `),
    shopTerm
      ? prisma.shop.findMany({
          where: {
            username: { contains: shopTerm, mode: "insensitive" as const },
            sellerProfile: { status: "APPROVED", deletedAt: null },
          },
          select: { id: true, name: true, username: true, slug: true, logoUrl: true },
          take: limit,
        })
      : Promise.resolve([]),
  ]);

  const products: SuggestProduct[] = productRows.map((p) => ({
    id: p.id,
    slug: p.slug,
    title: p.title,
    price: Number(p.price),
    imageUrl: p.images[0]?.url ?? null,
  }));

  const queries: SuggestQuery[] =
    popularRows.length > 0
      ? popularRows
      : FALLBACK_POPULAR.filter((word) =>
          term ? word.includes(term) || term.includes(word) : true
        )
          .slice(0, limit)
          .map((query) => ({ query, count: 0 }));

  return { products, categories: categoryRows, queries, shops: shopRows };
}

/**
 * অটোকমপ্লিট সাজেশন। DB/নেটওয়ার্ক ব্যর্থ হলে খালি তালিকা ফেরত দেয় —
 * সার্চ বক্স কখনো এরর দেখাবে না।
 */
export async function getSearchSuggestions(
  rawQuery: string,
  limit = 5
): Promise<SearchSuggestions> {
  const term = normalizeSuggestQuery(rawQuery);
  try {
    return await cached(`search-suggest:${term}:${limit}`, SUGGEST_CACHE_TTL, () =>
      loadSuggestions(term, limit)
    );
  } catch {
    return { products: [], categories: [], queries: [], shops: [] };
  }
}
