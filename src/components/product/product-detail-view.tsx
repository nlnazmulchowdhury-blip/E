import type { ReactNode } from "react";
import Link from "next/link";
import { formatBDT } from "@/lib/format";
import { ProductGallery } from "@/components/product/product-gallery";
import { StarRating } from "@/components/product/star-rating";
import { Separator } from "@/components/ui/separator";

export type ProductDetailData = {
  title: string;
  categoryName: string;
  /** ক্যাটাগরি লিংক — প্রিভিউতে থাকে না */
  categoryHref?: string;
  /** শেষ দাম (ফ্ল্যাশ সেল হলে সেটিই) */
  price: number;
  compareAtPrice: number | null;
  stock: number;
  images: { id: string; url: string; alt?: string | null }[];
  videoUrl?: string | null;
  description: string;
  ratingAvg: number;
  ratingCount: number;
};

// প্রোডাক্ট ডিটেল পেজের মূল ডিজাইন — আসল পেজ ও প্রিভিউ দুটোই এই একই কোড ব্যবহার করে
export function ProductDetailView({
  data,
  actions,
  sellerCard,
  reviews,
  related,
}: {
  data: ProductDetailData;
  /** কার্ট/বায়ার বাটন ইত্যাদি (প্রিভিউতে থাকেনা বা নিষ্ক্রিয় থাকে) */
  actions?: ReactNode;
  sellerCard?: ReactNode;
  /** রিভিউ সেকশনের ডান কলাম */
  reviews?: ReactNode;
  related?: ReactNode;
}) {
  const compareAt =
    data.compareAtPrice && data.compareAtPrice > data.price ? data.compareAtPrice : null;
  const discount = compareAt
    ? Math.round(((compareAt - data.price) / compareAt) * 100)
    : null;
  const outOfStock = data.stock === 0;

  return (
    <div className="mx-auto max-w-7xl px-4 py-2 md:py-8">
      <nav className="mb-0 text-xs text-muted-foreground md:mb-6 md:text-sm">
        <Link href="/" className="hover:text-foreground">
          হোম
        </Link>
        {" / "}
        {data.categoryHref ? (
          <Link href={data.categoryHref} className="hover:text-foreground">
            {data.categoryName}
          </Link>
        ) : (
          <span>{data.categoryName || "ক্যাটাগরি"}</span>
        )}
      </nav>

      <div className="grid min-w-0 gap-2.5 md:gap-10 lg:grid-cols-2">
        {/* Images */}
        <ProductGallery
          images={data.images}
          title={data.title}
          videoUrl={data.videoUrl}
        />

        {/* Info */}
        <div className="min-w-0 space-y-3 rounded-2xl border bg-card p-4 shadow-sm md:space-y-5 md:p-6">
          <div className="min-w-0">
            <h1 className="break-words text-xl font-bold leading-7 [overflow-wrap:anywhere] md:mt-1 md:text-3xl md:leading-9">
              {data.title}
            </h1>
          </div>

          <div className="flex flex-wrap items-end justify-between gap-x-3 gap-y-1">
            <div className="flex items-end gap-3">
              <span className="text-2xl font-bold text-primary md:text-4xl">
                {formatBDT(data.price)}
              </span>
              {compareAt && (
                <>
                  <span className="text-sm text-muted-foreground line-through md:text-lg">
                    {formatBDT(compareAt)}
                  </span>
                  {discount !== null && discount > 0 && (
                    <span className="text-sm font-semibold text-primary">-{discount}%</span>
                  )}
                </>
              )}
            </div>

            <p className="pb-1 text-sm font-semibold">
              {outOfStock ? (
                <span className="text-danger">স্টক নেই</span>
              ) : (
                <span className="text-success">স্টকে আছে</span>
              )}
            </p>
          </div>

          {actions}

          <Separator />

          <div className="rounded-xl bg-muted/30 p-4">
            <h2 className="mb-2 font-semibold">প্রোডাক্ট বিবরণ</h2>
            <p className="whitespace-pre-line break-words text-sm leading-relaxed text-muted-foreground [overflow-wrap:anywhere]">
              {data.description}
            </p>
          </div>

          {sellerCard}
        </div>
      </div>

      {/* Reviews */}
      <section className="mt-14">
        <h2 className="mb-6 text-xl font-bold">রিভিউ ও রেটিং</h2>
        <div className="grid gap-8 lg:grid-cols-[320px_1fr]">
          <div className="rounded-xl border bg-card p-6 text-center">
            <p className="text-5xl font-bold">{data.ratingAvg.toFixed(1)}</p>
            <div className="mt-2 flex justify-center">
              <StarRating rating={data.ratingAvg} size="size-5" />
            </div>
            <p className="mt-2 text-sm text-muted-foreground">
              {data.ratingCount}টি রিভিউয়ের ভিত্তিতে
            </p>
          </div>
          <div className="space-y-4">{reviews}</div>
        </div>
      </section>

      {related}
    </div>
  );
}
