import { requireAdminOrStaff } from "@/lib/permissions";
import { getSellerPanelConfig } from "@/lib/seller-panel";
import { SellerPanelSettingsForm } from "@/components/admin/seller-panel-settings-form";

export const dynamic = "force-dynamic";

export const metadata = { title: "সেলার প্যানেল নিয়ন্ত্রণ" };

export default async function AdminSellerPanelPage() {
  await requireAdminOrStaff("settings");
  const config = await getSellerPanelConfig();

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-1 text-2xl font-bold">সেলার প্যানেল নিয়ন্ত্রণ</h1>
      <p className="mb-6 text-sm text-muted-foreground">
        সেলার প্যানেলের কোন মেনু/ফিচার চালু থাকবে আর ডিফল্ট সেটিংস কী হবে তা ঠিক করুন
      </p>
      <SellerPanelSettingsForm
        defaults={{
          modules: config.modules,
          announcement: config.announcement,
          autoApproveProducts: config.autoApproveProducts,
          minWithdrawal: config.minWithdrawal,
        }}
      />
    </div>
  );
}
