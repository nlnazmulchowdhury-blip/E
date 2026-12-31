import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { auth } from "@/auth";
import { getProductBySlug, getRelatedProducts } from "@/lib/data";
import { recordFeedback, syncProductToGorse } from "@/lib/gorse";
import { stockOf } from "@/lib/inventory";
import { StarRating } from "@/components/product/star-rating";
import { ProductCard } from "@/components/product/product-card";
import { ProductDetailView } from "@/components/product/product-detail-view";
import { ProductPurchasePanel } from "@/components/product/product-purchase-panel";
import { OrderContactButtons } from "@/components/product/order-contact-buttons";
import { SellerCard } from "@/components/product/seller-card";
import { ReviewForm } from "@/components/product/review-form";
import { hasDeliveredPurchase } from "@/lib/reviews";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function ProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product || product.status === "REJECTED" || product.deletedAt) notFound();

  const session = await auth();
  const userId = session?.user?.id;
  // Gorse-এ প্রোডাক্ট ইনডেক্স + ভিউ ফিডব্যাক (নীরবে, ব্যর্থ হলে সাইট চলে)
  if (product.status === "APPROVED" && !product.deletedAt) {
    void syncProductToGorse(product);
    if (userId) void recordFeedback(userId, product.id, "view");
  }
  // ইউজার-সংক্রান্ত কুয়েরিগুলো একসাথে চালাই (আগে একটার পর একটা চলত)
  const [userReview, canReview, wishlisted] = await Promise.all([
    userId
      ? prisma.review.findUnique({
          where: { userId_productId: { userId, productId: product.id } },
        })
      : Promise.resolve(null),
    // প্রোডাক্টটি কিনে হাতে পাওয়ার পরেই রিভিউ দেওয়ার সুযোগ
    userId ? hasDeliveredPurchase(userId, product.id) : Promise.resolve(false),
    userId
      ? prisma.wishlistItem.findUnique({
          where: { userId_productId: { userId, productId: product.id } },
        })
      : Promise.resolve(null),
  ]);
  const price = Number(product.price);
  const compareAt = product.compareAtPrice ? Number(product.compareAtPrice) : null;
  const flashPrice = product.isFlashSale && product.flashSalePrice
    ? Number(product.flashSalePrice)
    : null;
  const displayPrice = flashPrice ?? price;
  const stock = stockOf(product.inventory);
  const outOfStock = stock === 0;

  // কালার/সাইজের সাথে যুক্ত ছবি
  const optionImages = (product.optionImages ?? {}) as {
    colors?: Record<string, string>;
    sizes?: Record<string, string>;
  };

  return (
    <ProductDetailView
      data={{
        title: product.title,
        categoryName: product.category.name,
        categoryHref: `/categories/${product.category.slug}`,
        price: displayPrice,
        compareAtPrice: compareAt,
        stock,
        images: product.images,
        videoUrl: product.videoUrl,
        description: product.description,
        highlights: product.highlights,
        ratingAvg: product.ratingAvg,
        ratingCount: product.ratingCount,
      }}
      actions={
        <>
          <ProductPurchasePanel
            productId={product.id}
            outOfStock={outOfStock}
            stock={stock}
            initialWishlisted={!!wishlisted}
            colors={product.colors}
            sizes={product.sizes}
            colorImages={optionImages.colors ?? {}}
            sizeImages={optionImages.sizes ?? {}}
          />

          <OrderContactButtons title={product.title} slug={product.slug} />
        </>
      }
      sellerCard={
        <SellerCard
          shop={product.seller?.shop ?? null}
          title={product.title}
          slug={product.slug}
        />
      }
      reviews={
        <>
          {canReview ? (
            <ReviewForm productId={product.id} hasReviewed={!!userReview} />
          ) : (
            <div className="rounded-xl border bg-card p-5">
              <h3 className="mb-2 font-semibold">একটি রিভিউ লিখুন</h3>
              <p className="text-sm text-muted-foreground">
                {userId ? (
                  "রিভিউ দেওয়া যাবে শুধু প্রোডাক্টটি কিনে হাতে পাওয়ার পরে — অর্ডারটি ডেলিভারড হলে এখানে রেটিং ও মতামত লেখার ঘর দেখা যাবে।"
                ) : (
                  <>
                    রিভিউ দিতে হলে{" "}
                    <Link href="/login" className="font-medium text-primary hover:underline">
                      লগইন
                    </Link>{" "}
                    করুন এবং প্রোডাক্টটি কিনে হাতে পাওয়ার পরে রিভিউ দিন।
                  </>
                )}
              </p>
            </div>
          )}
          {product.reviews.length === 0 ? (
            <p className="rounded-xl border bg-card p-8 text-center text-sm text-muted-foreground">
              এখনো কোনো রিভিউ নেই — প্রথম রিভিউটি আপনি লিখুন!
            </p>
          ) : (
            product.reviews.map((r) => (
              <div key={r.id} className="rounded-xl border bg-card p-5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="flex size-8 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
                      {r.user.name?.charAt(0) ?? "?"}
                    </span>
                    <span className="text-sm font-medium">{r.user.name}</span>
                  </div>
                  <StarRating rating={r.rating} />
                </div>
                {r.comment && (
                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                    {r.comment}
                  </p>
                )}
                <p className="mt-2 text-xs text-muted-foreground">
                  {new Intl.DateTimeFormat("bn-BD", { dateStyle: "long" }).format(r.createdAt)}
                </p>
              </div>
            ))
          )}
        </>
      }
      related={
        // Related — পেজের নিচের অংশ, তাই মূল তথ্যের পরে আলাদা স্ট্রিমে আসে
        <Suspense
          fallback={
            <div className="mt-14 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="animate-pulse space-y-2 rounded-xl border p-3">
                  <div className="aspect-square rounded-lg bg-muted" />
                  <div className="h-3 w-3/4 rounded bg-muted" />
                  <div className="h-3 w-1/2 rounded bg-muted" />
                </div>
              ))}
            </div>
          }
        >
          <RelatedProducts categoryId={product.categoryId} productId={product.id} />
        </Suspense>
      }
    />
  );
}

async function RelatedProducts({
  categoryId,
  productId,
}: {
  categoryId: string;
  productId: string;
}) {
  const related = await getRelatedProducts(categoryId, productId);
  if (related.length === 0) return null;

  return (
    <section className="mt-14">
      <h2 className="mb-6 text-xl font-bold">সম্পর্কিত প্রোডাক্ট</h2>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        {related.map((p) => (
          <ProductCard key={p.id} product={p} />
        ))}
      </div>
    </section>
  );
}
