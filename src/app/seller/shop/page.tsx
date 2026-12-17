import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { prisma } from "@/lib/prisma";
import { resolveSellerProfile } from "@/lib/seller-context";
import { getShopProducts } from "@/lib/data";
import { ProductCard } from "@/components/product/product-card";
import Link from "next/link";
import { Plus } from "lucide-react";
import { EditableShopCover } from "@/components/seller/editable-shop-cover";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const t = await getTranslations("SellerShop");
  return { title: t("title") };
}

export default async function SellerShopPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const t = await getTranslations("SellerShop");

  const profile = await resolveSellerProfile(session);
  if (!profile || profile.status !== "APPROVED" || !profile.shop) {
    redirect("/access-denied");
  }

  const products = await getShopProducts(profile.id);

  // এখানে আগে অর্ডারকারী ইউজার গোনা হত (ফollower নয়) — তাই অনুসরণকারী ১ জন
  // থাকলেও "0 Followers" দেখাত, আর কেউ ফলো না করেও কেনাকাটা করলে সংখ্যা বাড়ত
  const followerCount = await prisma.shopFollow.count({ where: { shopId: profile.shop.id } });

  const totalReviews = products.reduce((s, p) => s + (p.ratingCount ?? 0), 0);
  const weightedRating = totalReviews
    ? products.reduce((s, p) => s + (p.ratingAvg ?? 0) * (p.ratingCount ?? 0), 0) / totalReviews
    : 0;

  return (
    <div className="space-y-8">
      <EditableShopCover
        shop={{
          name: profile.shop.name,
          username: profile.shop.username,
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
          {t("products", { count: products.length })}
        </h2>
        {products.length === 0 ? (
          <p className="rounded-xl border bg-card p-10 text-center text-sm text-muted-foreground">
            {t("empty")}
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
            <Link
              href="/seller/products/new"
              className="group flex flex-col overflow-hidden rounded-xl border-2 border-dashed border-muted-foreground/30 bg-card transition-colors hover:border-primary"
            >
              <div className="relative flex aspect-square items-center justify-center bg-muted/40 text-muted-foreground transition-colors group-hover:text-primary">
                <Plus className="size-12" />
              </div>
              <div className="flex flex-1 flex-col items-center justify-center gap-2 p-3.5">
                <span className="flex h-10 w-full items-center justify-center rounded-md border border-primary font-semibold text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                  <Plus className="mr-1 size-4" /> {t("add")}
                </span>
              </div>
            </Link>
            {products.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
