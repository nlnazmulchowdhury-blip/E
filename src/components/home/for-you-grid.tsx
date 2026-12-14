"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AddToCartButton } from "@/components/product/add-to-cart-button";
import { OrderButton } from "@/components/product/order-button";
import { WishlistButton } from "@/components/product/wishlist-button";
import { formatBDT } from "@/lib/format";
import { stockOf } from "@/lib/inventory";
import { fetchForYouPage } from "@/lib/actions/for-you";
import type { ForYouProduct } from "@/lib/for-you";

function ForYouCard({
  product,
  wishlisted,
}: {
  product: ForYouProduct;
  wishlisted: boolean;
}) {
  const t = useTranslations("Common");
  const price = product.price;
  const compareAt = product.compareAtPrice;
  const flashPrice = product.isFlashSale ? product.flashSalePrice : null;
  const displayPrice = flashPrice ?? price;
  const stock = stockOf(product.inventory);

  return (
    <div className="group relative flex flex-col overflow-hidden rounded-xl border bg-card shadow-sm transition-shadow hover:shadow-md">
      <div className="relative aspect-square overflow-hidden bg-muted">
        <Link
          href={`/products/${product.slug}`}
          prefetch={false}
          className="block size-full"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={product.images[0]?.url ?? "/placeholder.svg"}
            alt={product.title}
            width={600}
            height={600}
            loading="lazy"
            decoding="async"
            className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        </Link>
        <WishlistButton
          productId={product.id}
          initialWishlisted={wishlisted}
          className="opacity-100 transition-opacity duration-200 md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100"
        />
        {stock === 0 && (
          <div className="absolute inset-0 flex items-center justify-center bg-background/70">
            <Badge variant="secondary">{t("outOfStock")}</Badge>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-2 p-3.5">
        <Link
          href={`/products/${product.slug}`}
          prefetch={false}
          className="line-clamp-2 break-words text-sm font-medium leading-6 hover:text-primary [overflow-wrap:anywhere]"
        >
          {product.title}
        </Link>
        <div className="flex items-center justify-between gap-2">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="text-xl font-extrabold leading-none tracking-tight text-price">
              {formatBDT(displayPrice)}
            </span>
            {compareAt && compareAt > displayPrice && (
              <>
                <span className="text-sm text-muted-foreground line-through">
                  {formatBDT(compareAt)}
                </span>
                {displayPrice > 0 && (
                  <span className="text-xs font-semibold text-price">
                    {t("savePercent", {
                      percent: Math.round((1 - displayPrice / compareAt) * 100),
                    })}
                  </span>
                )}
              </>
            )}
          </div>
          <AddToCartButton
            productId={product.id}
            disabled={stock === 0}
            variant="outline"
            label=""
            toastMessage={t("addedToCart")}
            className="h-9 w-9 shrink-0 p-0 border-primary text-primary hover:bg-primary/5"
          />
        </div>
        <div className="mt-auto pt-1">
          <OrderButton
            productId={product.id}
            disabled={stock === 0}
            className="flex h-10 w-full items-center justify-center rounded-md border border-primary font-semibold text-primary transition-colors hover:bg-primary hover:text-primary-foreground"
          />
        </div>
      </div>
    </div>
  );
}

export function ForYouGrid({
  initialProducts,
  initialWishlisted,
  initialHasMore,
}: {
  initialProducts: ForYouProduct[];
  initialWishlisted: string[];
  initialHasMore: boolean;
}) {
  const [products, setProducts] = useState<ForYouProduct[]>(initialProducts);
  const [wishlisted, setWishlisted] = useState<Set<string>>(
    new Set(initialWishlisted)
  );
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [offset, setOffset] = useState(initialProducts.length);
  const [pending, startTransition] = useTransition();

  const loadMore = () => {
    startTransition(async () => {
      const res = await fetchForYouPage(offset);
      setProducts((prev) => [...prev, ...res.products]);
      setWishlisted((prev) => {
        const next = new Set(prev);
        res.wishlistedIds.forEach((id) => next.add(id));
        return next;
      });
      setHasMore(res.hasMore);
      setOffset((o) => o + res.products.length);
    });
  };

  return (
    <>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        {products.map((p) => (
          <ForYouCard key={p.id} product={p} wishlisted={wishlisted.has(p.id)} />
        ))}
      </div>
      {hasMore && (
        <div className="mt-6 flex justify-center">
          <Button
            type="button"
            variant="outline"
            onClick={loadMore}
            disabled={pending}
          >
            {pending ? "লোড হচ্ছে..." : "আরো দেখুন"}
          </Button>
        </div>
      )}
    </>
  );
}