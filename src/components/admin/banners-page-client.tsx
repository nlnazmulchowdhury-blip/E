"use client";

import { useState } from "react";
import { Images } from "lucide-react";
import Link from "next/link";
import { BannerForm } from "@/components/admin/banner-form";
import { BannerIntervalForm } from "@/components/admin/banner-interval-form";
import { AdminHeroPreview } from "@/components/admin/hero-preview";
import type { BannerPreviewItem, CollageImage } from "@/components/admin/banner-preview";
import type { BannerSlide, SlideImage } from "@/components/home/hero-slider";

export function AdminBannersClient({
  products,
  banners,
  collageImages,
  heroBanners,
  intervalSeconds,
}: {
  products: { id: string; title: string; slug: string }[];
  banners: BannerPreviewItem[];
  collageImages: CollageImage[];
  heroBanners: { id: string; title: string | null; subtitle: string | null; imageUrl: string; linkUrl: string | null }[];
  /** অটোপ্লে বিরতি (সেকেন্ড) */
  intervalSeconds: number;
}) {
  const [liveValues, setLiveValues] = useState<{
    title: string;
    subtitle: string;
    imageUrl: string;
    linkUrl: string;
    position: string;
    isActive: boolean;
  } | null>(null);
  const [liveExtras, setLiveExtras] = useState<{ key: number; imageUrl: string }[]>([]);

  const liveHeroBanners: BannerSlide[] = [];
  if (liveValues && liveValues.position === "HERO" && liveValues.imageUrl.trim()) {
    liveHeroBanners.push({
      id: "live-current",
      title: liveValues.title,
      subtitle: liveValues.subtitle,
      imageUrl: liveValues.imageUrl,
      linkUrl: liveValues.linkUrl || null,
    });
  }
  if (liveValues && liveValues.position === "HERO") {
    for (const extra of liveExtras) {
      if (extra.imageUrl.trim()) {
        liveHeroBanners.push({
          id: `live-extra-${extra.key}`,
          title: null,
          subtitle: null,
          imageUrl: extra.imageUrl,
          linkUrl: null,
        });
      }
    }
  }

  const allHeroBanners = [...heroBanners, ...liveHeroBanners];

  return (
    <>
      <AdminHeroPreview
        images={collageImages as SlideImage[]}
        banners={allHeroBanners}
        intervalSeconds={intervalSeconds}
        actions={
          <Link
            href="/admin/banners/all"
            aria-label="সব ব্যানার দেখুন"
            title="সব ব্যানার দেখুন"
            className="flex size-9 shrink-0 items-center justify-center rounded-lg border bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <Images className="size-4" />
          </Link>
        }
      />
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold">ব্যানার ম্যানেজমেন্ট</h1>
        </div>

        <div className="rounded-xl border bg-card p-5">
          <BannerForm
            products={products}
            others={banners}
            collageImages={collageImages}
            heading={<h2 className="font-semibold">নতুন ব্যানার</h2>}
            onLiveChange={(v, extras) => {
              setLiveValues({
                title: v.title,
                subtitle: v.subtitle,
                imageUrl: v.imageUrl,
                linkUrl: v.linkUrl,
                position: v.position,
                isActive: v.isActive,
              });
              setLiveExtras(extras);
            }}
          />
        </div>

        <div className="rounded-xl border bg-card p-5">
          <h2 className="mb-3 font-semibold">স্লাইডার গতি</h2>
          <BannerIntervalForm defaultValue={intervalSeconds} />
        </div>
      </div>
    </>
  );
}