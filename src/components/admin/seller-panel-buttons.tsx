import { Eye, RotateCcw } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { openSellerPanel, closeSellerPanel } from "@/lib/actions/admin-seller-view";
import { Button } from "@/components/ui/button";

// অ্যাডমিন প্যানেল থেকে সেলার প্যানেল খোলার বাটন
export async function OpenSellerPanelButton({ sellerId }: { sellerId: string }) {
  const t = await getTranslations("Seller");
  return (
    <form action={openSellerPanel.bind(null, sellerId)}>
      <Button type="submit" size="sm" variant="outline">
        <Eye className="size-4" />
        {t("sellerPanelBtn")}
      </Button>
    </form>
  );
}

// সেলার প্যানেলের উপর দেখানো অ্যাডমিন বার
export async function AdminSellerViewBar({ shopName }: { shopName: string }) {
  const t = await getTranslations("Seller");
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary bg-primary px-4 py-3 text-warning-hover">
      <p className="text-sm">
        <span className="font-semibold">{t("adminViewPrefix")}</span> {t("adminViewBeforeShop")} <span className="font-semibold">{shopName}</span> {t("adminViewAfterShop")}
      </p>
      <form action={closeSellerPanel}>
        <Button type="submit" size="sm" variant="outline">
          <RotateCcw className="size-4" />
          {t("backToAdminPanel")}
        </Button>
      </form>
    </div>
  );
}
