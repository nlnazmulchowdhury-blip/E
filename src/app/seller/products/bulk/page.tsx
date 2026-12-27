import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { resolveSellerProfile } from "@/lib/seller-context";
import { BulkProductUpload } from "@/components/seller/bulk-product-upload";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function SellerBulkUploadPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const profile = await resolveSellerProfile(session);
  if (!profile || profile.status !== "APPROVED") redirect("/access-denied");

  const tSeller = await getTranslations("Seller");

  return (
    <div className="max-w-2xl">
      <Button asChild variant="ghost" size="sm" className="mb-4 -ml-2">
        <Link href="/seller/products">
          <ArrowLeft className="size-4" />
          {tSeller("backToList")}
        </Link>
      </Button>
      <h1 className="mb-2 text-2xl font-bold">Bulk Upload</h1>
      <p className="mb-4 text-sm text-muted-foreground">
        Excel ফাইল থেকে ১০০০টা পর্যন্ত প্রোডাক্ট একসাথে জমা দিন।
      </p>
      <BulkProductUpload />
    </div>
  );
}
