import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { prisma } from "@/lib/prisma";
import { resolveSellerProfile } from "@/lib/seller-context";
import { getActiveCategories, getCategoryAttributes } from "@/lib/category-service";
import { CategorySelector } from "@/components/seller/category-selector";
import { SellerProductForm } from "@/components/seller/seller-product-form";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const t = await getTranslations("SellerProductForm");
  return { title: t("newTitle") };
}

export default async function SellerNewProductPage({
  searchParams,
}: {
  searchParams: Promise<{ categoryId?: string }>;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const t = await getTranslations("SellerProductForm");
  const tSeller = await getTranslations("Seller");

  const profile = await resolveSellerProfile(session);
  if (!profile || profile.status !== "APPROVED") redirect("/access-denied");

  const { categoryId } = await searchParams;
  // শুধু চালু (active) ও দৃশ্যমান ক্যাটাগরি — inactive ক্যাটাগরি বা তার বংশধর দেখাবে না
  const active = await getActiveCategories();
  const categoryOptions = active.map((c) => ({
    id: c.id,
    name: c.name,
    slug: c.slug,
    parentId: c.parentId,
    sortOrder: c.sortOrder,
    imageUrl: c.imageUrl,
  }));

  let selected = categoryId ? active.find((c) => c.id === categoryId) ?? null : null;
  let notice: string | undefined;
  if (categoryId && !selected) {
    notice = "নির্বাচিত ক্যাটাগরিটি এখন চালু নেই বা পাওয়া যায়নি — নিচ থেকে অন্য ক্যাটাগরি বেছে নিন।";
  }
  if (selected) {
    // লিফ (সন্তানবিহীন) ক্যাটাগরি বাধ্যতামূলক
    const childCount = await prisma.category.count({ where: { parentId: selected.id } });
    if (childCount > 0) {
      notice = "এটি একটি প্যারেন্ট ক্যাটাগরি — শেষ স্তরের (লিফ) ক্যাটাগরি নির্বাচন করুন।";
      selected = null;
    }
  }

  if (!selected) {
    return (
      <div className="max-w-2xl">
        <Button asChild variant="ghost" size="sm" className="mb-4 -ml-2">
          <Link href="/seller/products">
            <ArrowLeft className="size-4" />
            {tSeller("backToList")}
          </Link>
        </Button>
        <h1 className="mb-2 text-2xl font-bold">{t("newTitle")}</h1>
        <p className="mb-6 text-sm text-muted-foreground">
          ধাপ ১: প্রোডাক্টের ক্যাটাগরি নির্বাচন করুন
        </p>
        <CategorySelector categories={categoryOptions} notice={notice} />
      </div>
    );
  }

  const attributeRows = await getCategoryAttributes(selected.id);
  const attributes = attributeRows.map((a) => ({
    id: a.id,
    name: a.name,
    displayName: a.displayName,
    inputType: a.inputType,
    isRequired: a.isRequired,
    isFilterable: a.isFilterable,
    isVisible: a.isVisible,
    defaultValue: a.defaultValue,
    validationConfig: a.validationConfig,
    sortOrder: a.sortOrder,
    options: a.options.map((o) => ({
      id: o.id,
      label: o.label,
      value: o.value,
      sortOrder: o.sortOrder,
    })),
  }));

  return (
    <div className="w-full">
      <Button asChild variant="ghost" size="sm" className="mb-4 -ml-2">
        <Link href="/seller/products">
          <ArrowLeft className="size-4" />
          {tSeller("backToList")}
        </Link>
      </Button>
      <h1 className="mb-2 text-2xl font-bold">{t("newTitle")}</h1>

      <SellerProductForm
        categories={categoryOptions}
        defaults={{
          title: "",
          description: "",
          price: "",
          compareAtPrice: "",
          stock: "",
          imageUrls: "",
          categoryId: selected.id,
          highlights: "",
          videoUrl: "",
          promotionImageUrl: "",
          promotionLongImageUrl: "",
          packageLength: "",
          packageWidth: "",
          packageHeight: "",
          warrantyType: "",
          warrantyDuration: "",
          warrantyPolicy: "",
          returnPolicy: "",
        }}
        attributes={attributes}
      />
    </div>
  );
}
