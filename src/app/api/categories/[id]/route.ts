import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getActiveCategories, getCategoryAttributes } from "@/lib/category-service";
import { buildCategoryTree, categoryPath } from "@/lib/category-tree";

export const dynamic = "force-dynamic";

// GET /api/categories/[id] — ক্যাটাগরির বিস্তারিত: পথ, সন্তান, দৃশ্যমান অ্যাট্রিবিউট
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const active = await getActiveCategories();
  const tree = buildCategoryTree(active);
  const category = active.find((c) => c.id === id);
  if (!category) {
    return NextResponse.json({ error: "ক্যাটাগরি খুঁজে পাওয়া যায়নি" }, { status: 404 });
  }
  const children = tree.childrenOf.get(id) ?? [];
  const path = categoryPath(tree, id);
  const attributes = await getCategoryAttributes(id);
  return NextResponse.json({
    category: {
      id: category.id,
      name: category.name,
      slug: category.slug,
      parentId: category.parentId,
      imageUrl: category.imageUrl,
      description: category.description,
      sortOrder: category.sortOrder ?? 0,
      isActive: category.isActive,
    },
    path: path.map((p) => ({ id: p.id, name: p.name, slug: p.slug })),
    pathLabel: path.map((p) => p.name).join(" › "),
    children: children.map((c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      imageUrl: active.find((x) => x.id === c.id)?.imageUrl ?? null,
      isLeaf: (tree.childrenOf.get(c.id) ?? []).length === 0,
    })),
    isLeaf: children.length === 0,
    attributes,
  });
}
