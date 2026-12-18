import { cache } from "react";
import { prisma } from "@/lib/prisma";
import { CACHE_TTL, cached } from "@/lib/cache";
import { buildCategoryTree, descendantIds } from "@/lib/category-tree";

const IMAGES = { images: { orderBy: { position: "asc" as const } } };
const INVENTORY = { inventory: true };

// হেডার, মোবাইল নেভ, হোম, সার্চ — সবাই একই ক্যাটাগরি লিস্ট চায়। Workers-এ
// প্রতিটি কুয়েরির জন্য নতুন কানেকশন লাগে, তাই কয়েক সেকেন্ডের জন্য ক্যাশ করি।
// ক্যাটাগরি এখন ৩-স্তরের গাছ; নেভিগেশন/হোম/সার্চ-ফিল্টারে শুধু রুট ক্যাটাগরি দেখাই।
export async function getCategories() {
  const { all } = await getCategoryTree();
  return all.filter((c) => !c.parentId).sort((a, b) => a.name.localeCompare(b.name));
}

/** সব ক্যাটাগরি (৩ স্তরের গাছ) + ডেসেন্ড্যান্ট হিসাবের হেল্পার — সার্ভার-সাইড ক্যাশড */
export async function getCategoryTree() {
  const all = await cached("category-tree", CACHE_TTL, () =>
    prisma.category.findMany({
      include: { _count: { select: { products: { where: { status: "APPROVED", deletedAt: null } } } } },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    })
  );
  return { all, tree: buildCategoryTree(all) };
}

/**
 * স্টোরফ্রন্টে প্যারেন্ট ক্যাটাগরি খুললে তার সব সন্তানের (যত গভীরই হোক) প্রোডাক্টও দেখাবে।
 * DB-তে product.count + product.findMany চালানোর আগে categoryId-র তালিকা বের করে দেয়।
 */
export async function categoryIdsForSlug(slug: string): Promise<{ ids: string[]; name: string } | null> {
  const { all, tree } = await getCategoryTree();
  const root = all.find((c) => c.slug === slug);
  if (!root) return null;
  return { ids: [root.id, ...descendantIds(tree, root.id)], name: root.name };
}

export async function getFlashSaleProducts() {
  return prisma.product.findMany({
    where: {
      status: "APPROVED",
      deletedAt: null,
      isFlashSale: true,
      inventory: { some: { stock: { gt: 0 } } },
    },
    include: { ...IMAGES, ...INVENTORY, category: true },
    take: 10,
    orderBy: { createdAt: "desc" },
  });
}

export async function getNewArrivals() {
  return prisma.product.findMany({
    where: { status: "APPROVED", deletedAt: null },
    include: { ...IMAGES, ...INVENTORY, category: true },
    take: 10,
    orderBy: { createdAt: "desc" },
  });
}

export async function getBestRatedProducts() {
  return prisma.product.findMany({
    where: { status: "APPROVED", deletedAt: null, ratingCount: { gt: 0 } },
    include: { ...IMAGES, ...INVENTORY, category: true },
    take: 10,
    orderBy: { ratingAvg: "desc" },
  });
}

// হোম হিরোর কোলাজে মাত্র ৯টি ছবি লাগে। পুরো প্রোডাক্ট লিস্টের জন্য অপেক্ষা না
// করে একটি হালকা কুয়েরি দিয়ে হিরো আগে আঁকা যায়, বাকি সেকশনগুলো পরে স্ট্রিম হয়।
export async function getHeroCollageImages() {
  return cached("hero-collage", CACHE_TTL, async () => {
    const rows = await prisma.product.findMany({
      where: { status: "APPROVED", deletedAt: null },
      select: {
        id: true,
        title: true,
        images: { select: { url: true }, orderBy: { position: "asc" }, take: 1 },
      },
      orderBy: { createdAt: "desc" },
      take: 9,
    });

    return rows.map((row) => ({
      url: row.images[0]?.url ?? "/placeholder.svg",
      title: row.title,
    }));
  });
}

export async function getProductsByCategory(slug: string, page = 1) {
  const pageSize = 12;
  // প্যারেন্ট/সাব-ক্যাটাগরি খুললে তার সব বংশধর ক্যাটাগরির প্রোডাক্টও আসে
  const scope = await categoryIdsForSlug(slug);
  const where = {
    status: "APPROVED" as const,
    deletedAt: null,
    categoryId: scope ? { in: scope.ids } : undefined,
  };
  const [total, products] = await Promise.all([
    prisma.product.count({ where }),
    prisma.product.findMany({
      where,
      include: { ...IMAGES, ...INVENTORY, category: true },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);
  return { products, total, pages: Math.max(1, Math.ceil(total / pageSize)) };
}

export async function searchProducts(params: {
  q?: string;
  category?: string;
  sort?: string;
  minPrice?: number;
  maxPrice?: number;
  inStock?: boolean;
  page?: number;
}) {
  const pageSize = 12;
  const page = params.page ?? 1;
  // ক্যাটাগরি ফিল্টার: প্যারেন্ট/সাব-ক্যাটাগরি বাছলে তার বংশধরদের প্রোডাক্টও দেখাই
  const categoryScope = params.category ? await categoryIdsForSlug(params.category) : null;
  const where = {
    status: "APPROVED" as const,
    deletedAt: null,
    ...(params.q
      ? {
          OR: [
            { title: { contains: params.q, mode: "insensitive" as const } },
            { description: { contains: params.q, mode: "insensitive" as const } },
          ],
        }
      : {}),
    ...(params.category
      ? { categoryId: categoryScope ? { in: categoryScope.ids } : "__none__" }
      : {}),
    ...(params.minPrice !== undefined || params.maxPrice !== undefined
      ? {
          price: {
            ...(params.minPrice !== undefined ? { gte: params.minPrice } : {}),
            ...(params.maxPrice !== undefined ? { lte: params.maxPrice } : {}),
          },
        }
      : {}),
    ...(params.inStock ? { inventory: { some: { stock: { gt: 0 } } } } : {}),
  };

  const orderBy =
    params.sort === "price-asc"
      ? ({ price: "asc" } as const)
      : params.sort === "price-desc"
        ? ({ price: "desc" } as const)
        : params.sort === "rating"
          ? ({ ratingAvg: "desc" } as const)
          : ({ createdAt: "desc" } as const);

  const [total, products] = await Promise.all([
    prisma.product.count({ where }),
    prisma.product.findMany({
      where,
      include: { ...IMAGES, ...INVENTORY, category: true },
      orderBy,
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ]);
  return { products, total, pages: Math.max(1, Math.ceil(total / pageSize)) };
}

export async function getProductBySlug(slug: string) {
  return prisma.product.findUnique({
    where: { slug },
    include: {
      images: { orderBy: { position: "asc" } },
      inventory: true,
      category: true,
      seller: { include: { shop: true } },
      reviews: {
        include: { user: { select: { name: true, avatarUrl: true } } },
        orderBy: { createdAt: "desc" },
        take: 10,
      },
    },
  });
}

export async function getRelatedProducts(categoryId: string, excludeId: string) {
  return prisma.product.findMany({
    where: {
      status: "APPROVED",
      deletedAt: null,
      categoryId,
      id: { not: excludeId },
      inventory: { some: { stock: { gt: 0 } } },
    },
    include: { ...IMAGES, ...INVENTORY },
    take: 4,
    orderBy: { ratingAvg: "desc" },
  });
}

export async function getCart(userId: string) {
  return prisma.cartItem.findMany({
    where: { userId },
    include: {
      product: { include: { images: { orderBy: { position: "asc" } }, inventory: true } },
    },
    orderBy: { createdAt: "desc" },
  });
}

// ব্যাজে আলাদা প্রোডাক্টের সংখ্যা দেখাই — কার্ট ড্রয়ারে যতগুলো লাইন আছে ঠিক ততটা
// (দ্রয়ারে Organic Serum ×২ + Headphone ×৩ = ২টি প্রোডাক্ট, তাই ব্যাজও ২)
export async function getCartCount(userId: string) {
  return prisma.cartItem.count({ where: { userId } });
}

export async function getWishlist(userId: string) {
  return prisma.wishlistItem.findMany({
    // সফ্ট-ডিলিট/অননুমোদিত প্রোডাক্ট উইশলিস্টে দেখাব না — ওগুলোতে ক্লিক করলে ৪০৪ হয়
    where: { userId, product: { status: "APPROVED", deletedAt: null } },
    include: {
      product: { include: { images: { orderBy: { position: "asc" } }, inventory: true } },
    },
    orderBy: { createdAt: "desc" },
  });
}

// প্রোডাক্ট কার্ড যখন লগইন করা ইউজারের জন্য রেন্ডার হয়, তখন প্রতিটি কার্ড
// আলাদা কুয়েরি করলে এক পেজেই ৩০টি কানেকশন খুলে যায়। তাই React-এর cache() দিয়ে
// একই রিকোয়েস্টের সব কার্ডের জন্য একবারই কুয়েরি চালাই। আগে এখানে ১০ সেকেন্ডের
// টাইম-ক্যাশ ছিল — সার্ভার অ্যাকশন অন্য মডিউল লেয়ারে চলায় ইনভ্যালিডেশন পৌঁছাত না,
// ফলে হার্ট আইকন পুরোনো (খালি) অবস্থা দেখিয়ে অ্যাড/রিমুভ দুটোই ভুল লাগত।
export const getWishlistedProductIds = cache(
  async (userId: string): Promise<ReadonlySet<string>> => {
    const rows = await prisma.wishlistItem.findMany({
      where: { userId },
      select: { productId: true },
    });
    return new Set(rows.map((row) => row.productId));
  }
);

export async function getUserAddresses(userId: string) {
  return prisma.address.findMany({
    where: { userId },
    orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
  });
}

export async function getOrders(userId: string) {
  return prisma.order.findMany({
    where: { userId, parentId: null },
    include: {
      subOrders: {
        include: {
          items: { include: { product: { include: { images: { orderBy: { position: "asc" } } } } } },
          shipment: true,
          seller: { include: { shop: true } },
        },
        orderBy: { createdAt: "asc" },
      },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function getOrderById(userId: string, orderId: string) {
  return prisma.order.findFirst({
    where: { id: orderId, userId },
    include: {
      subOrders: {
        include: {
          items: { include: { product: { include: { images: { orderBy: { position: "asc" } } } } } },
          shipment: true,
          seller: { include: { shop: true, user: { select: { phone: true } } } },
          statusHistory: { orderBy: { createdAt: "desc" } },
        },
        orderBy: { createdAt: "asc" },
      },
      statusHistory: { orderBy: { createdAt: "desc" } },
      payment: true,
    },
  });
}

export async function getPendingProducts() {
  return prisma.product.findMany({
    where: { status: "PENDING", deletedAt: null },
    include: { category: true, images: { orderBy: { position: "asc" } }, inventory: true },
    orderBy: { createdAt: "asc" },
  });
}

export async function getActiveBanners() {
  return prisma.banner.findMany({
    where: { isActive: true },
    orderBy: [{ position: "asc" }, { sortOrder: "asc" }],
  });
}

export async function getAdminStats() {
  const [customers, sellers, products, orders, pendingProducts, revenue] = await Promise.all([
    prisma.user.count({ where: { role: "CUSTOMER" } }),
    prisma.user.count({ where: { role: "SELLER" } }),
    prisma.product.count({ where: { deletedAt: null } }),
    // সাব-অর্ডারও Order রো — parentId: null না দিলে একই অর্ডার দুবার গোনা হয়
    prisma.order.count({ where: { parentId: null } }),
    prisma.product.count({ where: { status: "PENDING", deletedAt: null } }),
    prisma.order.aggregate({
      _sum: { total: true },
      where: { paymentStatus: "PAID", parentId: null },
    }),
  ]);
  return { customers, sellers, products, orders, pendingProducts, revenue: revenue._sum.total ?? 0 };
}

export async function getUnreadNotificationCount(userId: string) {
  return prisma.notification.count({ where: { userId, read: false } });
}

export async function getNotifications(userId: string) {
  return prisma.notification.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
}

const SHOP_BY_SLUG_INCLUDE = {
  sellerProfile: {
    include: {
      _count: {
        select: { products: { where: { status: "APPROVED", deletedAt: null } } },
      },
    },
  },
  _count: {
    select: { followers: true },
  },
} as const;

export async function getShopBySlug(slug: string) {
  let raw = (slug ?? "").trim();
  try {
    raw = decodeURIComponent(raw);
  } catch {
    // encoded না হলে যেমন আছে তেমনই
  }
  const trimmed = raw;
  if (trimmed.startsWith("@")) {
    const username = trimmed.slice(1).trim();
    if (!username) return null;
    return prisma.shop.findUnique({
      where: { username },
      include: SHOP_BY_SLUG_INCLUDE,
    });
  }
  const bySlug = await prisma.shop.findUnique({
    where: { slug: trimmed },
    include: SHOP_BY_SLUG_INCLUDE,
  });
  if (bySlug) return bySlug;
  return prisma.shop.findUnique({
    where: { username: trimmed },
    include: SHOP_BY_SLUG_INCLUDE,
  });
}

export async function getShopProducts(sellerProfileId: string) {
  return prisma.product.findMany({
    where: { sellerId: sellerProfileId, status: "APPROVED", deletedAt: null },
    include: { ...IMAGES, ...INVENTORY, category: true },
    orderBy: { createdAt: "desc" },
  });
}
