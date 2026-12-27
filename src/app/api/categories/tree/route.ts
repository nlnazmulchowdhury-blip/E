import { NextResponse } from "next/server";
import { getActiveCategories, buildNestedTree } from "@/lib/category-service";

export const dynamic = "force-dynamic";

// GET /api/categories/tree — শুধু চালু ক্যাটাগরির নেস্টেড ট্রি (leaf বাধ্যতামূলক বোঝাতে isLeaf)
export async function GET() {
  const active = await getActiveCategories();
  return NextResponse.json({ tree: buildNestedTree(active) });
}
