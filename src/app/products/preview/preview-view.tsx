"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ProductDetailView } from "@/components/product/product-detail-view";
import { SellerCardView, type SellerCardShop } from "@/components/product/seller-card-view";
import { PREVIEW_DRAFT_KEY, type PreviewDraft } from "@/lib/preview-draft";

export function PreviewView({
  shop,
  whatsappUrl,
}: {
  shop: SellerCardShop | null;
  whatsappUrl: string | null;
}) {
  const [draft, setDraft] = useState<PreviewDraft | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    function read() {
      try {
        const raw = localStorage.getItem(PREVIEW_DRAFT_KEY);
        setDraft(raw ? (JSON.parse(raw) as PreviewDraft) : null);
      } catch {
        setDraft(null);
      }
      setLoaded(true);
    }
    // অন্য ট্যাবে ফর্মে লেখা বদলালে এখানে হালনাগাদ হয়
    function onStorage(e: StorageEvent) {
      if (e.key === PREVIEW_DRAFT_KEY) read();
    }
    read();
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  if (!loaded) return null;

  if (!draft) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <h1 className="text-lg font-semibold">প্রিভিউ দেখানোর জন্য কোনো তথ্য নেই</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          প্রোডাক্ট ফর্মে তথ্য লিখে “প্রিভিউ” বাটনে ক্লিক করুন।
        </p>
        <Link
          href="/seller/products/new"
          className="mt-4 inline-flex h-10 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground"
        >
          প্রোডাক্ট ফর্মে যান
        </Link>
      </div>
    );
  }

  return (
    <ProductDetailView
      data={{
        title: draft.title || "প্রোডাক্টের নাম",
        categoryName: draft.categoryName,
        price: Number(draft.price) || 0,
        compareAtPrice: Number(draft.compareAtPrice) || null,
        stock: Number(draft.stock) || 0,
        images: draft.imageUrls.map((url, i) => ({
          id: `preview-${i}`,
          url,
          alt: draft.title,
        })),
        videoUrl: draft.videoUrl,
        description: draft.description,
        highlights: (draft.highlights ?? "")
          .split(/\r?\n/)
          .map((s) => s.trim())
          .filter(Boolean),
        ratingAvg: 0,
        ratingCount: 0,
      }}
      actions={
        <div className="flex gap-3">
          <span className="flex h-10 flex-1 items-center justify-center rounded-lg border border-primary bg-white text-base font-semibold text-primary md:h-11">
            কার্টে যোগ করুন
          </span>
          <span className="flex h-10 flex-1 items-center justify-center rounded-lg bg-brand text-base font-semibold text-[#1F2937] md:h-11">
            এখনই কিনুন
          </span>
        </div>
      }
      sellerCard={shop ? <SellerCardView shop={shop} whatsappUrl={whatsappUrl} /> : null}
      reviews={
        <>
          <div className="rounded-xl border bg-card p-5">
            <h3 className="mb-2 font-semibold">একটি রিভিউ লিখুন</h3>
            <p className="text-sm text-muted-foreground">
              রিভিউ দেওয়া যাবে শুধু প্রোডাক্টটি কিনে হাতে পাওয়ার পরে — অর্ডারটি ডেলিভারড হলে এখানে রেটিং ও মতামত লেখার ঘর দেখা যাবে।
            </p>
          </div>
          <p className="rounded-xl border bg-card p-8 text-center text-sm text-muted-foreground">
            এখনো কোনো রিভিউ নেই — প্রথম রিভিউটি আপনি লিখুন!
          </p>
        </>
      }
    />
  );
}
