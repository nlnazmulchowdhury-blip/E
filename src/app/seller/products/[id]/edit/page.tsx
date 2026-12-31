import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { prisma } from "@/lib/prisma";
import { resolveSellerProfile } from "@/lib/seller-context";
import { stockOf } from "@/lib/inventory";
import { getAllCategories, getActiveCategories, getCategoryAttributes } from "@/lib/category-service";
import { categoryPath, buildCategoryTree } from "@/lib/category-tree";
import { listingQuality } from "@/lib/listing-quality";
import { SellerProductForm } from "@/components/seller/seller-product-form";
import DeleteProductButton from "@/components/shared/delete-product-button";
import { deleteSellerProduct } from "@/lib/actions/seller";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const t = await getTranslations("SellerProductForm");
  return { title: t("editTitle") };
}

export default async function SellerEditProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user) redirect("/login");

  const t = await getTranslations("SellerProductForm");
  const locale = (await getLocale()) === "en" ? "en" : "bn";
  const tSeller = await getTranslations("Seller");
  const tStatus = await getTranslations("ProductStatus");

  const profile = await resolveSellerProfile(session);
  if (!profile || profile.status !== "APPROVED") redirect("/access-denied");

  // Ownership চেক: অন্যের প্রোডাক্ট এডিট পেজও খোলা যাবে না
  const product = await prisma.product.findUnique({
    where: { id, sellerId: profile.id, deletedAt: null },
    include: { images: { orderBy: { position: "asc" } }, inventory: true },
  });
  if (!product) notFound();

  // পিকারে শুধু চালু ক্যাটাগরি; তবে পুরোনো প্রোডাক্টের বর্তমান ক্যাটাগরি নিষ্ক্রিয় হলেও
  // সেটি ও তার পথ দেখাতে হবে যাতে বর্তমান নির্বাচন বোঝা যায়
  const [activeCategories, allCategories] = await Promise.all([
    getActiveCategories(),
    getAllCategories(),
  ]);
  const activeIds = new Set(activeCategories.map((c) => c.id));
  const extraIds = new Set<string>();
  for (const node of categoryPath(buildCategoryTree(allCategories), product.categoryId)) {
    if (!activeIds.has(node.id)) extraIds.add(node.id);
  }
  const categories = [...activeCategories, ...allCategories.filter((c) => extraIds.has(c.id))].map(
    (c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      parentId: c.parentId,
      sortOrder: c.sortOrder,
    })
  );

  const attributeRows = await getCategoryAttributes(product.categoryId, true);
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
  const attributeValueRows = await prisma.productAttributeValue.findMany({
    where: { productId: product.id },
    select: { attributeId: true, value: true, optionId: true },
  });
  const initialAttributeValues: Record<string, { value: string; optionId?: string | null }> = {};
  for (const row of attributeValueRows) {
    initialAttributeValues[row.attributeId] = { value: row.value, optionId: row.optionId };
  }

  const optionImages = (product.optionImages ?? {}) as {
    colors?: Record<string, string>;
    sizes?: Record<string, string>;
  };

  // আগে inventory[0] পড়া হত — ভ্যারিয়েন্টযুক্ত প্রোডাক্টে লিস্টে ৬০ দেখিয়ে
  // এডিটে ০/১৫ দেখাত, আর সেভ করলে বেস রো-তে লেখা হত যা কার্যকর স্টক বদলাত না
  const inventoryRows = product.inventory.map((row) => ({
    variantId: row.variantId,
    stock: row.stock,
  }));
  const hasVariants = inventoryRows.some((row) => row.variantId !== null);
  const totalStock = stockOf(inventoryRows);

  const quality = listingQuality(
    {
      title: product.title,
      description: product.description,
      price: product.price,
      compareAtPrice: product.compareAtPrice,
      weight: product.weight,
      sku: product.sku,
      colors: product.colors,
      sizes: product.sizes,
      images: product.images,
    },
    locale
  );
  // স্কোরের মন্তব্য locale অনুযায়ী (bangla/en)
  const qualityLabel =
    locale === "en"
      ? quality.label
      : quality.label === "Excellent"
        ? "চমৎকার"
        : quality.label === "Good"
          ? "ভালো"
          : "দুর্বল";

  return (
    <div className="mx-auto w-full max-w-7xl">
      <Button asChild variant="ghost" size="sm" className="mb-4 -ml-2">
        <Link href="/seller/products">
          <ArrowLeft className="size-4" />
          {tSeller("backToList")}
        </Link>
      </Button>
      <div className="mb-6 flex items-center gap-3">
        <h1 className="text-2xl font-bold">{t("editTitle")}</h1>
        <Badge variant="secondary">
          {tStatus.has(product.status.toLowerCase())
            ? tStatus(product.status.toLowerCase())
            : product.status}
        </Badge>
      </div>
      <div className="mb-6 rounded-lg border p-4">
        <div className="mb-2 flex items-center gap-2">
          <span className="text-sm font-medium">{t("listingQualityScore")}</span>
          <span
            className={`text-lg font-bold ${
              quality.score >= 90
                ? "text-success"
                : quality.score >= 60
                  ? "text-warning-hover"
                  : "text-danger"
            }`}
          >
            {quality.score}/100 ({qualityLabel})
          </span>
        </div>
        <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
          {quality.tips.map((tip, i) => (
            <li key={i}>{tip}</li>
          ))}
        </ul>
      </div>

      <SellerProductForm
        categories={categories}
        productId={product.id}
        defaults={{
          title: product.title,
          description: product.description,
          price: product.price.toString(),
          compareAtPrice: product.compareAtPrice?.toString() ?? "",
          weight: product.weight?.toString() ?? "",
          stock: String(totalStock),
          imageUrls: product.images.map((i) => i.url).join("\n"),
          categoryId: product.categoryId,
          colors: product.colors,
          sizes: product.sizes,
          colorImages: optionImages.colors ?? {},
          sizeImages: optionImages.sizes ?? {},
          highlights: product.highlights.join("\n"),
          videoUrl: product.videoUrl ?? "",
          packageLength: product.packageLength?.toString() ?? "",
          packageWidth: product.packageWidth?.toString() ?? "",
          packageHeight: product.packageHeight?.toString() ?? "",
          dangerousGoods: product.dangerousGoods,
          warrantyType: product.warrantyType ?? "",
          warrantyDuration: product.warrantyDuration ?? "",
          warrantyPolicy: product.warrantyPolicy ?? "",
          returnPolicy: product.returnPolicy ?? "",
          freeDelivery: product.freeDelivery,
        }}
        stockReadOnly={hasVariants}
        attributes={attributes}
        initialAttributeValues={initialAttributeValues}
      />

      <div className="mt-8 border-t pt-4">
        <DeleteProductButton
          action={deleteSellerProduct.bind(null, product.id)}
          redirectTo="/seller/products"
        />
      </div>
    </div>
  );
}
