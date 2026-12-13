import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { resolveSellerProfile } from "@/lib/seller-context";
import { stockOf } from "@/lib/inventory";
import { SellerProductForm } from "@/components/seller/seller-product-form";
import DeleteProductButton from "@/components/shared/delete-product-button";
import { deleteSellerProduct } from "@/lib/actions/seller";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export const dynamic = "force-dynamic";

export const metadata = { title: "প্রোডাক্ট এডিট" };

const STATUS_LABELS: Record<string, string> = {
  PENDING: "অনুমোদন অপেক্ষায়",
  APPROVED: "অনুমোদিত",
  REJECTED: "বাতিল",
  INACTIVE: "নিষ্ক্রিয়",
};

export default async function SellerEditProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user) redirect("/login");

  const profile = await resolveSellerProfile(session);
  if (!profile || profile.status !== "APPROVED") redirect("/access-denied");

  // Ownership চেক: অন্যের প্রোডাক্ট এডিট পেজও খোলা যাবে না
  const product = await prisma.product.findUnique({
    where: { id, sellerId: profile.id, deletedAt: null },
    include: { images: { orderBy: { position: "asc" } }, inventory: true },
  });
  if (!product) notFound();

  const categories = await prisma.category.findMany({ orderBy: { name: "asc" } });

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

  return (
    <div className="max-w-2xl">
      <Button asChild variant="ghost" size="sm" className="mb-4 -ml-2">
        <Link href="/seller/products">
          <ArrowLeft className="size-4" />
          প্রোডাক্ট লিস্টে ফিরুন
        </Link>
      </Button>
      <div className="mb-6 flex items-center gap-3">
        <h1 className="text-2xl font-bold">প্রোডাক্ট এডিট</h1>
        <Badge variant="secondary">{STATUS_LABELS[product.status] ?? product.status}</Badge>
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
        }}
        stockReadOnly={hasVariants}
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
