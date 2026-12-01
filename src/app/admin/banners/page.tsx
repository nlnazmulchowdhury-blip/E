import Link from "next/link";
import { Images } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireAdminOrStaff } from "@/lib/permissions";
import { getHeroCollageImages } from "@/lib/data";
import { BannerForm } from "@/components/admin/banner-form";

export const dynamic = "force-dynamic";

export const metadata = { title: "ব্যানার ম্যানেজমেন্ট" };

export default async function AdminBannersPage() {
  await requireAdminOrStaff("banners");
  const [products, banners, collageImages] = await Promise.all([
    prisma.product.findMany({
      where: { deletedAt: null },
      select: { id: true, title: true, slug: true },
      orderBy: { title: "asc" },
      take: 500,
    }),
    // সাইটে থাকা বাকি ব্যানারগুলো প্রিভিউতে একসাথে দেখানোর জন্য
    prisma.banner.findMany({ orderBy: [{ position: "asc" }, { sortOrder: "asc" }] }),
    getHeroCollageImages(),
  ]);

  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">ব্যানার ম্যানেজমেন্ট</h1>
        <div className="flex flex-wrap items-center gap-3">
          {/* ডেস্কটপ/ট্যাব/ফোন টগল ও হাইড আইকন এখানে বসে (BannerForm থেকে পোর্টাল) */}
          <div id="banner-preview-controls" className="flex items-center gap-2" />
          <Link
            href="/admin/banners/all"
            aria-label="সব ব্যানার দেখুন"
            title="সব ব্যানার দেখুন"
            className="flex size-9 items-center justify-center rounded-lg border bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <Images className="size-4" />
          </Link>
        </div>
      </div>

      <div className="rounded-xl border bg-card p-5">
        <BannerForm
          products={products}
          others={banners}
          collageImages={collageImages}
          heading={<h2 className="font-semibold">নতুন ব্যানার</h2>}
        />
      </div>
    </div>
  );
}
