import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { resolveSellerProfile } from "@/lib/seller-context";
import { formatBDT } from "@/lib/format";
import { CreateAdForm } from "@/components/seller/create-ad-form";

export const dynamic = "force-dynamic";

export default async function SellerAdsPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const profile = await resolveSellerProfile(session);
  if (!profile || profile.status !== "APPROVED" || !profile.shop) redirect("/access-denied");

  const ads = await prisma.productAd.findMany({
    where: { sellerId: profile.id },
    include: { product: { select: { title: true } } },
    orderBy: { createdAt: "desc" },
  });

  const products = await prisma.product.findMany({
    where: { sellerId: profile.id, deletedAt: null },
    select: { id: true, title: true },
  });

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Seller Ads</h1>
      <p className="text-sm text-muted-foreground">Boost your products</p>

      <div className="rounded-xl border bg-card p-4">
        <h2 className="mb-1 font-semibold">Create Ad</h2>
        <p className="mb-3 text-sm text-muted-foreground">
          Wallet balance: <span className="font-semibold text-foreground">{formatBDT(Number(profile.balance))}</span>
        </p>
        <CreateAdForm products={products} />
      </div>

      <div className="space-y-3">
        {ads.map((ad) => (
          <div key={ad.id} className="rounded-xl border bg-card p-4 text-sm">
            <p className="font-medium">{ad.product.title}</p>
            <p>Budget: {formatBDT(ad.dailyBudget)}/day · Status: {ad.status}</p>
            <p>Impressions: {ad.impressions} · Clicks: {ad.clicks} · Sales: {ad.sales} · Spend: {formatBDT(ad.spend)}</p>
            <form action={async () => {
              "use server";
              const { toggleAd } = await import("@/lib/actions/seller-ads");
              await toggleAd(ad.id);
            }}>
              <button type="submit" className="mt-2 rounded border px-3 py-1">
                {ad.status === "ACTIVE" ? "Pause" : "Resume"}
              </button>
            </form>
          </div>
        ))}
        {ads.length === 0 && <p className="text-muted-foreground">No ads yet</p>}
      </div>
    </div>
  );
}
