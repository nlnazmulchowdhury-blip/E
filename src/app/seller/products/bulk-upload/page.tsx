import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { resolveSellerProfile } from "@/lib/seller-context";
import { prisma } from "@/lib/prisma";
import { BulkProductUpload } from "@/components/seller/bulk-product-upload";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const t = await getTranslations("SellerBulkUpload");
  return { title: t("title") };
}

export default async function SellerBulkUploadPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const profile = await resolveSellerProfile(session);
  if (!profile || profile.status !== "APPROVED") redirect("/access-denied");

  const t = await getTranslations("SellerBulkUpload");
  const tSeller = await getTranslations("Seller");
  const categories = await prisma.category.findMany({ select: { name: true }, orderBy: { name: "asc" } });

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6">
      <div>
        <Button asChild variant="ghost" size="sm" className="-ml-2 mb-2">
          <Link href="/seller/products">
            <ArrowLeft className="size-4" />
            {tSeller("backToList")}
          </Link>
        </Button>
        <h1 className="text-xl font-bold leading-tight sm:text-2xl">{t("title")}</h1>
      </div>

      <BulkProductUpload categories={categories.map((c) => c.name)} />
    </div>
  );
}
