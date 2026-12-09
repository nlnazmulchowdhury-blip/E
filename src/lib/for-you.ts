import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { isGorseEnabled, getRecommendedProductIds, getLatestProductIds } from "@/lib/gorse";

export type ForYouProduct = {
  id: string;
  title: string;
  slug: string;
  price: number;
  compareAtPrice: number | null;
  inventory: { variantId: string | null; stock: number }[];
  isFlashSale: boolean;
  flashSalePrice: number | null;
  ratingAvg: number;
  ratingCount: number;
  images: { url: string; alt: string | null }[];
};

const PAGE_SIZE = 10;
const POOL_SIZE = 60;

export async function getForYouPage(offset: number): Promise<{
  products: ForYouProduct[];
  wishlistedIds: string[];
  hasMore: boolean;
}> {
  const session = await auth();
  const userId = session?.user?.id;

  let ids: string[] = [];
  if (isGorseEnabled()) {
    ids = userId
      ? await getRecommendedProductIds(userId, POOL_SIZE)
      : await getLatestProductIds(POOL_SIZE);
  }
  if (ids.length === 0) {
    const rows = await prisma.product.findMany({
      where: { status: "APPROVED", deletedAt: null },
      orderBy: [{ ratingAvg: "desc" }, { createdAt: "desc" }],
      take: POOL_SIZE,
      select: { id: true },
    });
    ids = rows.map((r) => r.id);
  }

  const pageIds = ids.slice(offset, offset + PAGE_SIZE);
  if (pageIds.length === 0) {
    return { products: [], wishlistedIds: [], hasMore: false };
  }

  const rows = await prisma.product.findMany({
    where: { id: { in: pageIds }, status: "APPROVED", deletedAt: null },
    include: {
      images: { orderBy: { position: "asc" } },
      inventory: true,
    },
  });
  const byId = new Map(rows.map((p) => [p.id, p]));
  const ordered = pageIds.map((id) => byId.get(id)).filter(Boolean) as typeof rows;

  const products: ForYouProduct[] = ordered.map((p) => ({
    id: p.id,
    title: p.title,
    slug: p.slug,
    price: Number(p.price),
    compareAtPrice: p.compareAtPrice ? Number(p.compareAtPrice) : null,
    inventory: p.inventory.map((r) => ({ variantId: r.variantId, stock: r.stock })),
    isFlashSale: p.isFlashSale,
    flashSalePrice: p.flashSalePrice ? Number(p.flashSalePrice) : null,
    ratingAvg: Number(p.ratingAvg),
    ratingCount: p.ratingCount,
    images: p.images.map((i) => ({ url: i.url, alt: i.alt })),
  }));

  let wishlistedIds: string[] = [];
  if (userId && products.length > 0) {
    const w = await prisma.wishlistItem.findMany({
      where: { userId, productId: { in: products.map((p) => p.id) } },
      select: { productId: true },
    });
    wishlistedIds = w.map((x) => x.productId);
  }

  return {
    products,
    wishlistedIds,
    hasMore: offset + products.length < ids.length,
  };
}
