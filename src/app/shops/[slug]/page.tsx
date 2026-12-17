import { notFound } from "next/navigation";
import { Store, MapPin, Calendar, ShieldCheck, RefreshCw, MessageCircle } from "lucide-react";
import { getShopBySlug, getShopProducts } from "@/lib/data";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { toggleShopFollow } from "@/lib/actions/follow";
import { ProductCard } from "@/components/product/product-card";
import { ShopSortSelect } from "@/components/shop/shop-sort-select";
import { ShopSearchInput } from "@/components/shop/shop-search-input";

const PRODUCT_SORTS = ["popular", "newest", "price-low", "price-high"] as const;
type ProductSort = (typeof PRODUCT_SORTS)[number];

function isProductSort(value: string | undefined): value is ProductSort {
  return !!value && (PRODUCT_SORTS as readonly string[]).includes(value);
}

// ?sort= অনুযায়ী প্রোডাক্ট তালিকা সাজাই (আগে সিলেক্টটি onChangeহীন ছিল, কিছুই হত না)
function sortProducts<T extends {
  price: unknown;
  ratingCount?: number | null;
  createdAt: Date | string;
}>(products: T[], sort: ProductSort): T[] {
  const list = [...products];
  const time = (p: T) => new Date(p.createdAt).getTime();
  switch (sort) {
    case "newest":
      list.sort((a, b) => time(b) - time(a));
      break;
    case "price-low":
      list.sort((a, b) => Number(a.price) - Number(b.price));
      break;
    case "price-high":
      list.sort((a, b) => Number(b.price) - Number(a.price));
      break;
    default:
      list.sort((a, b) => (b.ratingCount ?? 0) - (a.ratingCount ?? 0) || time(b) - time(a));
  }
  return list;
}

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const shop = await getShopBySlug(slug);
  return { title: shop?.name ?? "শপ" };
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}

export default async function ShopPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ sort?: string; q?: string }>;
}) {
  const { slug } = await params;
  const { sort: rawSort, q: rawQuery } = await searchParams;
  const sort: ProductSort = isProductSort(rawSort) ? rawSort : "popular";
  const query = rawQuery?.trim() ?? "";
  const shop = await getShopBySlug(slug);
  const profile = shop?.sellerProfile;

  if (!shop || !profile || profile.deletedAt || profile.status !== "APPROVED") {
    notFound();
  }

  const allProducts = await getShopProducts(profile.id);
  const filteredProducts = query
    ? allProducts.filter((p) => p.title.toLowerCase().includes(query.toLowerCase()))
    : allProducts;
  const products = sortProducts(filteredProducts, sort);

  const session = await auth();
  const followerCount = shop?._count?.followers ?? 0;
  const isFollowing = session?.user?.id
    ? !!(await prisma.shopFollow.findUnique({
        where: { userId_shopId: { userId: session.user.id, shopId: shop.id } },
      }))
    : false;

  const totalReviews = allProducts.reduce((s, p) => s + (p.ratingCount ?? 0), 0);
  const weightedRating = totalReviews
    ? allProducts.reduce((s, p) => s + (p.ratingAvg ?? 0) * (p.ratingCount ?? 0), 0) / totalReviews
    : 0;

  const verified = Boolean(profile.verifiedAt);
  const joinedYear = profile.createdAt ? new Date(profile.createdAt).getFullYear() : null;

  return (
    <div className="mx-auto max-w-7xl px-4 py-4 md:py-8">
      {/* Banner */}
      <div className="overflow-hidden rounded-2xl">
        {shop.bannerUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={shop.bannerUrl}
            alt={shop.name}
            className="aspect-[3/1] w-full object-cover"
          />
        ) : (
          <div className="flex aspect-[3/1] w-full items-center justify-center bg-gradient-to-r from-primary/20 via-primary/10 to-primary/5">
            <span className="text-2xl font-bold text-primary/40">{shop.name}</span>
          </div>
        )}
      </div>

      {/* Profile card */}
      <div className="-mt-2 rounded-2xl border bg-card p-5 shadow-sm sm:-mt-4 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="flex flex-row items-center gap-4 sm:contents">
          {/* Avatar */}
          {shop.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={shop.logoUrl}
              alt={shop.name}
              className="size-20 shrink-0 rounded-full border-2 border-primary/30 object-cover"
            />
          ) : (
            <span className="flex size-20 shrink-0 items-center justify-center rounded-full border-2 border-primary/30 bg-primary/10 text-2xl font-bold text-primary">
              {initials(shop.name) || <Store className="size-9" />}
            </span>
          )}

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold">{shop.name}</h1>
                            {shop.username && (
                <span className="text-sm font-medium text-muted-foreground">@{shop.username}</span>
              )}
              {verified && (
                <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-600">
                  <svg
                    viewBox="0 0 24 24"
                    className="size-4"
                    aria-hidden="true"
                  >
                    {Array.from({ length: 12 }).map((_, i) => {
                      const a = (i * 30 * Math.PI) / 180;
                      const cx = Number((12 + 8.5 * Math.cos(a)).toFixed(4));
                      const cy = Number((12 + 8.5 * Math.sin(a)).toFixed(4));
                      return (
                        <circle
                          key={i}
                          cx={cx}
                          cy={cy}
                          r={3.2}
                          fill="#2563eb"
                        />
                      );
                    })}
                    <circle cx="12" cy="12" r="8.2" fill="#2563eb" />
                    <path
                      d="M7.5 12.3 L10.6 15.4 L16.8 9.2"
                      fill="none"
                      stroke="white"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </span>
              )}
            </div>
            <div className="mt-1.5 flex items-center gap-2">
              <span className="text-sm font-semibold text-primary">{followerCount} Followers</span>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
              <span className="font-medium text-foreground">
                {(weightedRating / 5 * 100).toFixed(0)}% Seller Ratings
              </span>
              {totalReviews > 0 && <span>{totalReviews} reviews</span>}
            </div>
          </div>
          </div>

          <div className="flex shrink-0 gap-2">
            <form action={toggleShopFollow.bind(null, shop.id)}>
              <button
                type="submit"
                className="rounded-xl border border-primary px-4 py-2 text-sm font-semibold text-primary transition-colors hover:bg-primary/5"
              >
                {isFollowing ? "Following" : "Follow"}
              </button>
            </form>
            <button
              type="button"
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
            >
              <MessageCircle className="size-4" />
              Chat Now
            </button>
          </div>
        </div>

        {/* metadata badges */}
        <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 border-t pt-4 text-xs text-muted-foreground">
          {joinedYear && (
            <span className="flex items-center gap-1.5">
              <Calendar className="size-3.5" />
              Joined {joinedYear}
            </span>
          )}
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="size-3.5" />
            Response 95%
          </span>
          <span className="flex items-center gap-1.5">
            <MapPin className="size-3.5" />
            Ships from {shop.address || "Dhaka"}
          </span>
          <span className="flex items-center gap-1.5">
            <RefreshCw className="size-3.5" />
            7-day return
          </span>
        </div>
      </div>

      {/* Products section */}
      <section className="mt-8">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-bold">
            Products
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <ShopSearchInput initial={query} />
            <span className="text-sm text-muted-foreground">Sort by:</span>
            <ShopSortSelect value={sort} />
          </div>
        </div>

        {products.length === 0 ? (
          <p className="rounded-xl border bg-card p-10 text-center text-sm text-muted-foreground">
            এই শপে এখনো কোনো প্রোডাক্ট নেই
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
            {products.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
