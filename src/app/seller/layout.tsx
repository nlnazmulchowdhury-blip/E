import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getAdminViewedSellerId, resolveSellerProfile } from "@/lib/seller-context";
import { SellerNav } from "@/components/seller/seller-nav";
import { AdminSellerViewBar } from "@/components/admin/seller-panel-buttons";
import { SellerVerificationPanel } from "@/components/seller/seller-verification-panel";

export default async function SellerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const t = await getTranslations("SellerNav");

  // সেলার নিজে হলে নিজের প্রোফাইল; স্টাফ হলে যে সেলারের অধীনে কাজ করে তার প্রোফাইল
  const profile = await resolveSellerProfile(session);
  // SUSPENDED/REJECTED/সফ্ট-ডিলিট করা সেলার ভেতরে ঢুকতে পারবে না
  if (
    !profile ||
    profile.deletedAt ||
    profile.status === "SUSPENDED" ||
    profile.status === "REJECTED" ||
    !profile.shop
  ) {
    redirect("/access-denied");
  }

  // অনুমোদনের অপেক্ষায় থাকা সেলারও লগইন করে নিজের তথ্য দেখতে ও ঠিক করতে পারে।
  // এখানে পুরো প্যানেল নয় — কেবল যাচাই প্যানেল দেখায়, তাই বন্ধ দরজায় আটকে থাকে না।
  if (profile.status === "PENDING") {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10">
        <SellerVerificationPanel
          email={session.user.email ?? null}
          shop={{
            name: profile.shop.name,
            description: profile.shop.description,
            address: profile.shop.address,
            bkashNumber: profile.bkashNumber,
            bankName: profile.bankName,
            bankAccountName: profile.bankAccountName,
            bankAccountNo: profile.bankAccountNo,
            phone: session.user.phone ?? null,
          }}
        />
      </div>
    );
  }

  // অ্যাডমিন হলে উপরে বার দেখে বোঝা যায় কার প্যানেলে আছেন
  const adminViewedSellerId = await getAdminViewedSellerId();

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      {adminViewedSellerId && <AdminSellerViewBar shopName={profile.shop.name} />}
      <SellerNav variant="mobile" />
      {/* ফোনে মেনু-বার ফিক্সড থাকায় কনটেন্ট যেন তার নিচে শুরু হয় */}
      <div aria-hidden className="h-12 md:hidden" />
      <div className="flex gap-8">
        <aside className="hidden w-56 shrink-0 md:block">
          <div className="mb-4 flex items-center gap-3 rounded-xl border bg-card p-3">
            {profile.shop.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={profile.shop.logoUrl} alt="" className="size-9 rounded-lg object-cover" />
            ) : (
              <span className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-sm font-bold text-primary">
                {profile.shop.name.charAt(0)}
              </span>
            )}
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{profile.shop.name}</p>
              <p className="text-xs text-muted-foreground">{t("panelTitle")}</p>
            </div>
          </div>
          <SellerNav variant="sidebar" />
        </aside>
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </div>
  );
}
