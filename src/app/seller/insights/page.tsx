import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { resolveSellerProfile } from "@/lib/seller-context";
import { formatBDT } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function SellerInsightsPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const profile = await resolveSellerProfile(session);
  if (!profile || profile.status !== "APPROVED" || !profile.shop) redirect("/access-denied");

  const myProducts = await prisma.product.findMany({
    where: { sellerId: profile.id, deletedAt: null },
    select: { id: true, title: true, price: true },
  });

  // Price recommendation: compare with other sellers' same-title products
  const recommendations = await Promise.all(
    myProducts.map(async (p) => {
      const others = await prisma.product.findMany({
        where: { title: p.title, sellerId: { not: profile.id }, deletedAt: null },
        select: { price: true },
      });
      if (others.length === 0) return null;
      const avg = others.reduce((s, o) => s + Number(o.price), 0) / others.length;
      if (Number(p.price) <= avg) return null;
      const suggested = Math.round(avg);
      const increasePct = Math.round(((Number(p.price) - suggested) / Number(p.price)) * 100);
      return { product: p, othersCount: others.length, avg, suggested, increasePct };
    })
  );
  const priceRecs = recommendations.filter(Boolean) as NonNullable<(typeof recommendations)[number]>[];

  // Selection insights: top search terms last 7 days
  const sevenDaysAgo = new Date(Date.now() - 7 * 86_400_000);
  const topQueries = await prisma.searchQueryLog.groupBy({
    by: ["query"],
    where: { createdAt: { gte: sevenDaysAgo } },
    _count: { query: true },
    orderBy: { _count: { query: "desc" } },
    take: 10,
  });

  const selectionInsights = topQueries.map((q) => {
    const hasProduct = myProducts.some((p) =>
      p.title.toLowerCase().includes(q.query.toLowerCase())
    );
    return { query: q.query, count: q._count.query, hasProduct };
  });

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Insights</h1>

      <section className="rounded-xl border bg-card p-4">
        <h2 className="font-semibold mb-3">Price Recommendation</h2>
        {priceRecs.length === 0 ? (
          <p className="text-sm text-muted-foreground">No suggestions right now.</p>
        ) : (
          <div className="space-y-2">
            {priceRecs.map((r) => (
              <div key={r.product.id} className="rounded border p-3 text-sm">
                <p className="font-medium">{r.product.title}</p>
                <p>
                  Your price: {formatBDT(Number(r.product.price))}. {r.othersCount} other sellers average{" "}
                  {formatBDT(r.avg)}. Consider {formatBDT(r.suggested)} to boost sales ~{r.increasePct}%.
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-xl border bg-card p-4">
        <h2 className="font-semibold mb-3">Selection Insights</h2>
        <p className="text-xs text-muted-foreground mb-2">Top searches last 7 days</p>
        {selectionInsights.length === 0 ? (
          <p className="text-sm text-muted-foreground">No search data.</p>
        ) : (
          <ul className="space-y-1 text-sm">
            {selectionInsights.map((s) => (
              <li key={s.query}>
                {s.query} ({s.count} searches){" "}
                {s.hasProduct ? "— you have this" : "— consider adding"}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
