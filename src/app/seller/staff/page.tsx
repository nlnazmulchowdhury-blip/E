import { getTranslations } from "next-intl/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/auth";
import { resolveSellerProfile } from "@/lib/seller-context";
import { SellerStaffCreateForm } from "@/components/seller/seller-staff-create-form";
import { SellerStaffPermissionsForm } from "@/components/seller/seller-staff-permissions-form";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getTranslations("SellerStaff");
  return { title: t("title") };
}

export default async function SellerStaffPage() {
  // মালিক-নির্ভর: layout already guards seller profile; here we just load staff.
  // We resolve seller profile via auth in a minimal way by querying staffSellerId null users? Instead, load by current seller.
  // Simpler: load staff where staffSellerId matches the seller profile of the session user.
  const t = await getTranslations("SellerStaff");
  const session = await auth();
  if (!session?.user?.id) {
    // layout handles redirect; fallback
    return null;
  }
  const profile = await resolveSellerProfile(session);
  if (!profile) {
    // সেলার/অ্যাডমিন প্রোফাইল নেই — স্টাফ হলে নিজের শপের তালিকা দেখায়
    const sellerId = session.user.staffSellerId;
    if (!sellerId) return null;
    const staffList = await prisma.user.findMany({
      where: { role: "STAFF", staffSellerId: sellerId },
      select: { id: true, name: true, email: true, permissions: true },
      orderBy: { createdAt: "asc" },
    });
    return (
      <div className="space-y-8">
        <h1 className="text-2xl font-bold">{t("title")}</h1>
        <p className="text-sm text-muted-foreground">{t("staffNotice")}</p>
        <div className="space-y-4">
          <h2 className="text-lg font-semibold">{t("accounts")}</h2>
          {staffList.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("noStaff")}</p>
          ) : (
            staffList.map((staff) => (
              <div key={staff.id} className="rounded-xl border p-4">
                <p className="font-medium">{staff.name}</p>
                <p className="text-xs text-muted-foreground">{staff.email}</p>
                <p className="mt-2 text-xs text-muted-foreground">
                  {t("permissions", {
                    value:
                      Array.isArray(staff.permissions) && staff.permissions.length
                        ? (staff.permissions as string[]).join(", ")
                        : t("none"),
                  })}
                </p>
              </div>
            ))
          )}
        </div>
      </div>
    );
  }

  const staffList = await prisma.user.findMany({
    where: { role: "STAFF", staffSellerId: profile.id },
    select: { id: true, name: true, email: true, permissions: true },
    orderBy: { createdAt: "asc" },
  });

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold">{t("title")}</h1>

      <SellerStaffCreateForm />

      <div className="space-y-4">
        <h2 className="text-lg font-semibold">{t("accounts")}</h2>
        {staffList.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("noStaff")}</p>
        ) : (
          staffList.map((staff) => <SellerStaffPermissionsForm key={staff.id} staff={staff} />)
        )}
      </div>
    </div>
  );
}
