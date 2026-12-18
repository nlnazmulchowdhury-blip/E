import Link from "next/link";
import { getCategoryTree } from "@/lib/data";
import { descendantIds } from "@/lib/category-tree";

export const dynamic = "force-dynamic";

export const metadata = { title: "সব ক্যাটাগরি" };

export default async function CategoriesPage() {
  const { all, tree } = await getCategoryTree();
  const roots = tree.childrenOf.get(null) ?? [];

  // প্যারেন্ট কার্ডে প্রোডাক্ট সংখ্যায় সন্তানদের প্রোডাক্টও যোগ হয় (ক্যাটাগরি পেজের মতোই)
  const productCount = new Map<string, number>();
  for (const c of all) {
    productCount.set(c.id, (c as { _count?: { products?: number } })._count?.products ?? 0);
  }
  const totalFor = (id: string) =>
    [id, ...descendantIds(tree, id)].reduce((sum, x) => sum + (productCount.get(x) ?? 0), 0);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <h1 className="mb-2 text-2xl font-bold">সব ক্যাটাগরি</h1>
      <p className="mb-8 text-sm text-muted-foreground">আপনার পছন্দের ক্যাটাগরি বেছে নিন</p>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {roots.map((root) => {
          const kids = tree.childrenOf.get(root.id) ?? [];
          return (
            <div key={root.id} className="flex flex-col gap-3 rounded-xl border bg-card p-5">
              <Link
                href={`/categories/${root.slug}`}
                className="flex items-center justify-between gap-2 font-semibold transition-colors hover:text-primary"
              >
                <span>{root.name}</span>
                <span className="shrink-0 text-xs font-normal text-muted-foreground">
                  {totalFor(root.id)} প্রোডাক্ট
                </span>
              </Link>
              {kids.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {kids.map((kid) => (
                    <Link
                      key={kid.id}
                      href={`/categories/${kid.slug}`}
                      className="rounded-full border px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:border-primary hover:text-primary"
                    >
                      {kid.name}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
