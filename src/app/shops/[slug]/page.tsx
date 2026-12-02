import { notFound } from "next/navigation";
import { Store, MapPin, Package, Star, Calendar, ShieldCheck, RefreshCw, MessageCircle } from "lucide-react";
import { getShopBySlug, getShopProducts } from "@/lib/data";
import { ProductCard } from "@/components/product/product-card";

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
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const shop = await getShopBySlug(slug);
  const profile = shop?.sellerProfile;

  if (!shop || !profile || profile.deletedAt || profile.status !== "APPROVED") {
    notFound();
  }

  const products = await getShopProducts(profile.id);

  const totalReviews = products.reduce((s, p) => s + (p.ratingCount ?? 0), 0);
  const weightedRating = totalReviews
    ? products.reduce((s, p) => s + (p.ratingAvg ?? 0) * (p.ratingCount ?? 0), 0) / totalReviews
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
            className="h-40 w-full object-cover sm:h-52 md:h-64"
          />
        ) : (
          <div className="flex h-40 w-full items-center justify-center bg-gradient-to-r from-primary/20 via-primary/10 to-primary/5 sm:h-52 md:h-64">
            <span className="text-2xl font-bold text-primary/40">{shop.name}</span>
          </div>
        )}
      </div>

      {/* Profile card */}
      <div className="-mt-6 rounded-2xl border bg-card p-5 shadow-sm sm:-mt-8 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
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
              {verified && (
                <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-600">
                  <svg
                    viewBox="0 0 24 24"
                    className="size-4"
                    aria-hidden="true"
                  >
                    {Array.from({ length: 12 }).map((_, i) => {
                      const a = (i * 30 * Math.PI) / 180;
                      const cx = 12 + 8.5 * Math.cos(a);
                      const cy = 12 + 8.5 * Math.sin(a);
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
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
              <span className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((i) => (
                  <Star
                    key={i}
                    className={`size-3.5 ${i <= Math.round(weightedRating) ? "fill-amber-400 text-amber-400" : "text-muted-foreground/30"}`}
                  />
                ))}
                <span className="ml-1 font-semibold text-foreground">{weightedRating.toFixed(1)}</span>
              </span>
              <span>{totalReviews} reviews</span>
              <span className="flex items-center gap-1">
                <Package className="size-3.5" />
                {profile._count.products}টি প্রোডাক্ট
              </span>
            </div>
          </div>

          <div className="flex shrink-0 gap-2">
            <button
              type="button"
              className="rounded-xl border border-primary px-4 py-2 text-sm font-semibold text-primary transition-colors hover:bg-primary/5"
            >
              Follow
            </button>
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
            Products ({profile._count.products})
          </h2>
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">Sort by:</span>
            <select
              aria-label="Sort products"
              defaultValue="popular"
              className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
            >
              <option value="popular">Popular</option>
              <option value="newest">Newest</option>
              <option value="price-low">Price: Low to High</option>
              <option value="price-high">Price: High to Low</option>
            </select>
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
