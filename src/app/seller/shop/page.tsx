import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getShopProducts } from "@/lib/data";
import { ProductCard } from "@/components/product/product-card";
import { EditableShopCover } from "@/components/seller/editable-shop-cover";

export const dynamic = "force-dynamic";
export const metadata = { title: "My Shop" };

export default async function SellerShopPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const profile = await prisma.sellerProfile.findUnique({
    where: { userId: session.user.id },
    include: { shop: true },
  });
  if (!profile || profile.status !== "APPROVED" || !profile.shop) {
    redirect("/access-denied");
  }

  const products = await getShopProducts(profile.id);

  const followerRows = await prisma.order.groupBy({
    by: ["userId"],
    where: { sellerId: profile.id },
  });
  const followerCount = followerRows.length;

  const totalReviews = products.reduce((s, p) => s + (p.ratingCount ?? 0), 0);
  const weightedRating = totalReviews
    ? products.reduce((s, p) => s + (p.ratingAvg ?? 0) * (p.ratingCount ?? 0), 0) / totalReviews
    : 0;

  return (
    <div className="space-y-8">
      <EditableShopCover
        shop={{
          name: profile.shop.name,
          description: profile.shop.description,
          address: profile.shop.address,
          logoUrl: profile.shop.logoUrl,
          bannerUrl: profile.shop.bannerUrl,
          bkashNumber: profile.bkashNumber,
          bankName: profile.bankName,
          bankAccountName: profile.bankAccountName,
          bankAccountNo: profile.bankAccountNo,
        }}
        verified={Boolean(profile.verifiedAt)}
        weightedRating={weightedRating}
        totalReviews={totalReviews}
        productCount={products.length}
        followerCount={followerCount}
        joinedYear={profile.createdAt ? new Date(profile.createdAt).getFullYear() : null}
      />

      <section>
        <h2 className="mb-4 text-xl font-bold">
          Products ({products.length})
        </h2>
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
