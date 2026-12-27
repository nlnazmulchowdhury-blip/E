import { NextResponse } from "next/server";
import { getActiveCategories } from "@/lib/category-service";
import { buildCategoryTree, categoryPath } from "@/lib/category-tree";

export const dynamic = "force-dynamic";

// GET /api/categories/search?q= — চালু ক্যাটাগরিতে নাম/স্লাগ সার্চ, পথসহ
export async function GET(request: Request) {
  const q = (new URL(request.url).searchParams.get("q") ?? "").trim().toLowerCase();
  if (!q) return NextResponse.json({ results: [] });

  const active = await getActiveCategories();
  const tree = buildCategoryTree(active);
  const results = active
    .filter((c) => c.name.toLowerCase().includes(q) || c.slug.toLowerCase().includes(q))
    .slice(0, 60)
    .map((c) => {
      const path = categoryPath(tree, c.id);
      return {
        id: c.id,
        name: c.name,
        slug: c.slug,
        imageUrl: c.imageUrl,
        isLeaf: (tree.childrenOf.get(c.id) ?? []).length === 0,
        path: path.map((p) => p.name).join(" › "),
        pathIds: path.map((p) => p.id),
      };
    });
  return NextResponse.json({ results });
}
