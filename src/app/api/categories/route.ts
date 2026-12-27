import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { hasPermission } from "@/lib/permissions";
import { getAllCategories, getActiveCategories } from "@/lib/category-service";

export const dynamic = "force-dynamic";

// GET /api/categories?all=1&parentId=<id>&q=<text>
// ডিফল্টভাবে শুধু চালু (active) ক্যাটাগরি; all=1 দিলে inactive সহ (অ্যাডমিন পারমিশন লাগবে)
export async function GET(request: Request) {
  const url = new URL(request.url);
  const includeAll = url.searchParams.get("all") === "1";
  let categories = includeAll ? await getAllCategories() : await getActiveCategories();
  if (includeAll) {
    const session = await auth();
    if (!session?.user?.id || !hasPermission(session.user, "categories")) {
      return NextResponse.json({ error: "অনুমতি নেই" }, { status: 403 });
    }
  }
  const parentId = url.searchParams.get("parentId");
  if (parentId === "root") categories = categories.filter((c) => !c.parentId);
  else if (parentId) categories = categories.filter((c) => c.parentId === parentId);
  const q = (url.searchParams.get("q") ?? "").trim().toLowerCase();
  if (q) {
    categories = categories.filter(
      (c) => c.name.toLowerCase().includes(q) || c.slug.toLowerCase().includes(q)
    );
  }
  return NextResponse.json({
    categories: categories.map((c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      parentId: c.parentId,
      imageUrl: c.imageUrl,
      isActive: c.isActive,
      sortOrder: c.sortOrder ?? 0,
    })),
  });
}
