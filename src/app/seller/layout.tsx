import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { SellerNav } from "@/components/seller/seller-nav";

export default async function SellerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const profile = await prisma.sellerProfile.findUnique({
    where: { userId: session.user.id },
    include: { shop: true },
  });
  // SUSPENDED/REJECTED/সফ্ট-ডিলিট করা সেলার ভেতরে ঢুকতে পারবে না
  if (!profile || profile.deletedAt || profile.status !== "APPROVED" || !profile.shop) {
    redirect("/access-denied");
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <SellerNav variant="mobile" />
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
              <p className="text-xs text-muted-foreground">সেলার প্যানেল</p>
            </div>
          </div>
          <SellerNav variant="sidebar" />
        </aside>
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </div>
  );
}
