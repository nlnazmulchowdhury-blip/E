import { prisma } from "@/lib/prisma";
import { requireAdminOrStaff } from "@/lib/permissions";
import { getHeroCollageImages } from "@/lib/data";
import { getBannerIntervalSeconds } from "@/lib/site-settings";
import { AdminBannersClient } from "@/components/admin/banners-page-client";

export const dynamic = "force-dynamic";

export const metadata = { title: "ব্যানার ম্যানেজমেন্ট" };

export default async function AdminBannersPage() {
  await requireAdminOrStaff("banners");
  const [products, banners, collageImages, intervalSeconds] = await Promise.all([
    prisma.product.findMany({
      where: { deletedAt: null },
      select: { id: true, title: true, slug: true },
      orderBy: { title: "asc" },
      take: 500,
    }),
    prisma.banner.findMany({ orderBy: [{ position: "asc" }, { sortOrder: "asc" }] }),
    getHeroCollageImages(),
    getBannerIntervalSeconds(),
  ]);

  const heroBanners = banners
    .filter((b) => b.position === "HERO")
    .map((b) => ({
      id: b.id,
      title: b.title,
      subtitle: b.subtitle,
      imageUrl: b.imageUrl,
      linkUrl: b.linkUrl,
    }));

  const bannerItems = banners.map((b) => ({
    id: b.id,
    title: b.title,
    subtitle: b.subtitle,
    imageUrl: b.imageUrl,
    linkUrl: b.linkUrl,
    position: b.position,
    isActive: b.isActive,
  }));

  return (
    <AdminBannersClient
      products={products}
      banners={bannerItems}
      collageImages={collageImages}
      heroBanners={heroBanners}
      intervalSeconds={intervalSeconds}
    />
  );
}