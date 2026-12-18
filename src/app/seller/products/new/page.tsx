import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { prisma } from "@/lib/prisma";
import { resolveSellerProfile } from "@/lib/seller-context";
import { SellerProductForm } from "@/components/seller/seller-product-form";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const t = await getTranslations("SellerProductForm");
  return { title: t("newTitle") };
}

export default async function SellerNewProductPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const t = await getTranslations("SellerProductForm");
  const tSeller = await getTranslations("Seller");

  const profile = await resolveSellerProfile(session);
  if (!profile || profile.status !== "APPROVED") redirect("/access-denied");

  // পূর্ণ শ্রেণিবিন্যাস (রুট + উপ-শ্রেণি) — পিকার ধাপে ধাপে দেখায়
  const categories = await prisma.category.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: { id: true, name: true, slug: true, parentId: true, sortOrder: true },
  });

  return (
    <div className="max-w-2xl">
      <Button asChild variant="ghost" size="sm" className="mb-4 -ml-2">
        <Link href="/seller/products">
          <ArrowLeft className="size-4" />
          {tSeller("backToList")}
        </Link>
      </Button>
      <h1 className="mb-2 text-2xl font-bold">{t("newTitle")}</h1>
      <SellerProductForm categories={categories} />
    </div>
  );
}
