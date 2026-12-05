import { redirect } from "next/navigation";
import {
  BarChart3,
  Flag,
  MessageCircle,
  Package,
  Star,
  StarHalf,
} from "lucide-react";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getSellerReviewMeta } from "@/lib/seller-reviews";
import { ReviewCard } from "@/components/seller/review-card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Reviews & Ratings" };

function StarRow({ rating }: { rating: number }) {
  return (
    <span className="flex items-center gap-0.5" aria-label={`${rating} স্টার`}>
      {Array.from({ length: 5 }, (_, index) => (
        <Star
          key={index}
          className={cn(
            "size-3.5",
            index < Math.round(rating)
              ? "fill-amber-400 text-amber-400"
              : "fill-muted text-muted-foreground/30"
          )}
        />
      ))}
    </span>
  );
}

export default async function SellerReviewsPage({
  searchParams,
}: {
  searchParams: Promise<{ rating?: string }>;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const profile = await prisma.sellerProfile.findUnique({
    where: { userId: session.user.id },
    include: { shop: true },
  });
  if (!profile || profile.status !== "APPROVED" || !profile.shop) {
    redirect("/access-denied");
  }

  const [reviews, meta, products] = await Promise.all([
    prisma.review.findMany({
      where: { product: { sellerId: profile.id, deletedAt: null } },
      include: {
        user: { select: { name: true, avatarUrl: true } },
        product: {
          select: {
            id: true,
            title: true,
            images: { orderBy: { position: "asc" }, take: 1 },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 200,
    }),
    getSellerReviewMeta(profile.id),
    prisma.product.findMany({
      where: { sellerId: profile.id, deletedAt: null },
      select: {
        id: true,
        title: true,
        ratingAvg: true,
        ratingCount: true,
        images: { orderBy: { position: "asc" }, take: 1 },
      },
      orderBy: [{ ratingCount: "desc" }, { ratingAvg: "desc" }],
      take: 10,
    }),
  ]);

  const sp = (await searchParams) ?? {};
  const ratingParam = Number(sp.rating);
  const ratingFilter = [1, 2, 3, 4, 5].includes(ratingParam) ? ratingParam : null;
  const filteredReviews = ratingFilter
    ? reviews.filter((review) => review.rating === ratingFilter)
    : reviews;

  const totalReviews = reviews.length;
  const averageRating =
    totalReviews > 0
      ? reviews.reduce((sum, review) => sum + review.rating, 0) / totalReviews
      : 0;
  const repliedCount = reviews.filter((review) => meta.replies[review.id]).length;
  const reportedCount = reviews.filter((review) => meta.reports[review.id]).length;
  const ratingCounts = [5, 4, 3, 2, 1].map((rating) => ({
    rating,
    count: reviews.filter((review) => review.rating === rating).length,
  }));

  const stats = [
    { label: "Total Reviews", value: totalReviews, icon: Star },
    { label: "Average Rating", value: averageRating.toFixed(1), icon: StarHalf },
    { label: "Replied", value: repliedCount, icon: MessageCircle },
    { label: "Reported", value: reportedCount, icon: Flag },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">Reviews &amp; Ratings</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          গ্রাহকদের রিভিউ দেখুন, রিপ্লাই দিন এবং ফেক রিভিউ রিপোর্ট করুন।
        </p>
      </div>

      <section>
        <div className="mb-3">
          <div className="flex items-center gap-2">
            <Star className="size-5 text-primary" />
            <h2 className="font-semibold">All Product Reviews</h2>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Customer Review Details, Reply to Reviews এবং Report Fake Reviews — সব এক জায়গায়।
          </p>
        </div>

        <div className="mb-3 rounded-xl border bg-card p-3">
          <p className="mb-2 text-xs font-medium text-muted-foreground">1–5 Star Filter</p>
          <div className="flex flex-wrap gap-2">
            <a
              href="/seller/reviews"
              className={cn(
                "rounded-full border px-3 py-1.5 text-sm font-medium transition-colors",
                ratingFilter === null
                  ? "border-primary bg-primary text-primary-foreground"
                  : "bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground"
              )}
            >
              All
            </a>
            {[5, 4, 3, 2, 1].map((rating) => (
              <a
                key={rating}
                href={`/seller/reviews?rating=${rating}`}
                className={cn(
                  "inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors",
                  ratingFilter === rating
                    ? "border-primary bg-primary text-primary-foreground"
                    : "bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground"
                )}
              >
                {rating} <Star className="size-3 fill-current" />
              </a>
            ))}
          </div>
        </div>

        {filteredReviews.length === 0 ? (
          <p className="rounded-xl border bg-card p-6 text-center text-sm text-muted-foreground">
            এই ফিল্টারে কোনো রিভিউ নেই
          </p>
        ) : (
          <div className="space-y-3">
            {filteredReviews.map((review) => (
              <ReviewCard
                key={review.id}
                review={{
                  id: review.id,
                  rating: review.rating,
                  comment: review.comment,
                  createdAt: review.createdAt.toISOString(),
                  user: review.user,
                  product: { title: review.product.title },
                }}
                reply={meta.replies[review.id]}
                report={meta.reports[review.id]}
              />
            ))}
          </div>
        )}
      </section>

      <section>
        <div className="mb-3 flex items-center gap-2">
          <BarChart3 className="size-5 text-primary" />
          <h2 className="font-semibold">Review Statistics</h2>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {stats.map((stat) => (
            <div key={stat.label} className="rounded-xl border bg-card p-4">
              <div className="flex items-center gap-2 text-muted-foreground">
                <stat.icon className="size-4" />
                <span className="text-xs font-medium">{stat.label}</span>
              </div>
              <p className="mt-2 text-2xl font-bold">{stat.value}</p>
            </div>
          ))}
        </div>

        <div className="mt-4 rounded-xl border bg-card p-4">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-sm font-medium">Rating distribution</p>
            <Badge variant="secondary">
              {averageRating.toFixed(1)} / 5
            </Badge>
          </div>
          <div className="space-y-2">
            {ratingCounts.map((row) => {
              const percent = totalReviews > 0 ? (row.count / totalReviews) * 100 : 0;
              return (
                <div key={row.rating} className="flex items-center gap-2 text-sm">
                  <span className="w-10 shrink-0 text-muted-foreground">{row.rating} ★</span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-amber-400"
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                  <span className="w-12 text-right text-xs text-muted-foreground">
                    {row.count}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-center gap-2">
          <Package className="size-5 text-primary" />
          <h2 className="font-semibold">Product Rating Overview</h2>
        </div>

        <div className="overflow-x-auto rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Product</TableHead>
                <TableHead>Rating</TableHead>
                <TableHead>Reviews</TableHead>
                <TableHead>Stars</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {products.length === 0 && (
                <TableRow>
                  <TableCell colSpan={4} className="py-8 text-center text-muted-foreground">
                    এখনো কোনো প্রোডাক্ট নেই
                  </TableCell>
                </TableRow>
              )}
              {products.map((product) => (
                <TableRow key={product.id}>
                  <TableCell>
                    <div className="flex min-w-52 items-center gap-3">
                      {product.images[0]?.url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={product.images[0].url}
                          alt=""
                          className="size-9 rounded-lg object-cover"
                        />
                      ) : (
                        <span className="flex size-9 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                          <Package className="size-4" />
                        </span>
                      )}
                      <span className="max-w-64 truncate font-medium">{product.title}</span>
                    </div>
                  </TableCell>
                  <TableCell className="font-semibold">
                    {product.ratingCount > 0 ? product.ratingAvg.toFixed(1) : "—"}
                  </TableCell>
                  <TableCell>{product.ratingCount}</TableCell>
                  <TableCell>
                    <StarRow rating={product.ratingAvg} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </section>
    </div>
  );
}
