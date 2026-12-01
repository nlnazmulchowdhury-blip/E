import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireAdminOrStaff } from "@/lib/permissions";
import { getHeroCollageImages } from "@/lib/data";
import { BannerForm } from "@/components/admin/banner-form";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export const metadata = { title: "ব্যানার এডিট" };

export default async function AdminEditBannerPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await requireAdminOrStaff("banners");

  const [banner, products, otherBanners, collageImages] = await Promise.all([
    prisma.banner.findUnique({ where: { id } }),
    prisma.product.findMany({
      where: { deletedAt: null },
      select: { id: true, title: true, slug: true },
      orderBy: { title: "asc" },
      take: 500,
    }),
    prisma.banner.findMany({
      where: { id: { not: id } },
      orderBy: [{ position: "asc" }, { sortOrder: "asc" }],
    }),
    getHeroCollageImages(),
  ]);
  if (!banner) notFound();

  return (
    <div className="mx-auto max-w-4xl">
      <Button asChild variant="ghost" size="sm" className="mb-4">
        <Link href="/admin/banners/all">
          <ArrowLeft className="size-4" />
          ব্যানার লিস্টে ফিরুন
        </Link>
      </Button>
      <div className="rounded-xl border bg-card p-5">
        <BannerForm
          bannerId={banner.id}
          products={products}
          others={otherBanners}
          collageImages={collageImages}
          heading={<h1 className="text-2xl font-bold">ব্যানার এডিট</h1>}
          defaults={{
            title: banner.title ?? "",
            subtitle: banner.subtitle ?? "",
            imageUrl: banner.imageUrl,
            linkUrl: banner.linkUrl ?? "",
            position: banner.position,
            sortOrder: String(banner.sortOrder),
            isActive: banner.isActive,
          }}
        />
      </div>
    </div>
  );
}
