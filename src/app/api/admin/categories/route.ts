import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiPermission, readJsonBody, apiErrorResponse } from "@/lib/api-auth";
import {
  createCategoryRecord,
  logCategoryAudit,
  type CategoryInput,
} from "@/lib/category-service";

export const dynamic = "force-dynamic";

// GET /api/admin/categories — সব ক্যাটাগরি (inactive সহ), প্রোডাক্ট/সন্তান/অ্যাট্রিবিউট গণনাসহ
export async function GET() {
  const authResult = await requireApiPermission("categories");
  if (authResult.error) return authResult.error;

  const categories = await prisma.category.findMany({
    include: {
      _count: { select: { products: true, children: true, attributes: true } },
    },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });
  return NextResponse.json({ categories });
}

// POST /api/admin/categories — নতুন ক্যাটাগরি
export async function POST(request: Request) {
  const authResult = await requireApiPermission("categories");
  if (authResult.error) return authResult.error;

  try {
    const body = await readJsonBody(request);
    const category = await createCategoryRecord(body as CategoryInput);
    await logCategoryAudit(authResult.userId, "CREATE", category.id, {
      name: category.name,
      slug: category.slug,
    });
    return NextResponse.json({ category }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
