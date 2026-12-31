import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { Megaphone } from "lucide-react";
import { getAdminViewedSellerId, resolveSellerProfile } from "@/lib/seller-context";
import { getSellerPanelConfig, sellerModuleForPath } from "@/lib/seller-panel";
import { SellerNav } from "@/components/seller/seller-nav";
import { AdminSellerViewBar } from "@/components/admin/seller-panel-buttons";
import { SellerHeader } from "@/components/seller/seller-header";
import { SellerVerificationPanel } from "@/components/seller/seller-verification-panel";

export default async function SellerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");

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

  // অ্যাডমিন কোন মেনু/ফিচার বন্ধ রেখেছে তা দেখি — বন্ধ থাকলে পেজে ঢুকতে দিই না
  const panelConfig = await getSellerPanelConfig();
  const pathname = (await headers()).get("x-pathname") ?? "";
  const activeModule = sellerModuleForPath(pathname);
  if (activeModule && !panelConfig.modules[activeModule]) redirect("/access-denied");

  // অ্যাডমিন হলে উপরে বার দেখে বোঝা যায় কার প্যানেলে আছেন
  const adminViewedSellerId = await getAdminViewedSellerId();

  return (
    <>
      {/* হেডার পুরো প্রস্থ জুড়ে উপরে থাকে */}
      <SellerHeader
        shopName={profile.shop.name}
        shopLogoUrl={profile.shop.logoUrl}
        userName={session.user.name ?? profile.shop.name}
        userEmail={session.user.email ?? null}
        userId={session.user.id}
        balance={profile.balance.toString()}
      />
      <SellerNav variant="mobile" enabledModules={panelConfig.modules} />
      <div className="flex">
        {/* সাইডবার হেডারের নিচে পুরো উচ্চতার ফিক্স; ফুটার এলে তার আগেই শেষ হয় */}
        <aside className="hidden w-56 shrink-0 md:sticky md:top-14 md:block md:h-[calc(100vh-3.5rem)] md:self-start md:overflow-y-auto md:border-r md:border-neutral-border md:bg-card md:px-3 md:py-4">
          <SellerNav variant="sidebar" enabledModules={panelConfig.modules} />
        </aside>
        <div className="min-w-0 flex-1">
          <div className="w-full px-4 py-8">
            {/* ফোনে মেনু-বার ফিক্সড থাকায় কনটেন্ট যেন তার নিচে শুরু হয় */}
            <div aria-hidden className="h-12 md:hidden" />
            {panelConfig.announcement && (
              <div className="mb-5 flex items-start gap-2 rounded-xl border border-primary/30 bg-primary/5 px-4 py-3 text-sm">
                <Megaphone className="mt-0.5 size-4 shrink-0 text-primary" strokeWidth={1.75} />
                <p>{panelConfig.announcement}</p>
              </div>
            )}
            {adminViewedSellerId && <AdminSellerViewBar shopName={profile.shop.name} />}
            {children}
          </div>
        </div>
      </div>
    </>
  );
}
