import { NextResponse } from "next/server";
import { requireApiPermission, readJsonBody, apiErrorResponse } from "@/lib/api-auth";
import {
  getCategoryAttributes,
  saveCategoryAttributeRecord,
  logCategoryAudit,
  type AttributeInput,
} from "@/lib/category-service";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

// GET /api/admin/categories/[id]/attributes — লুকানো অ্যাট্রিবিউটসহ সব
export async function GET(_request: Request, { params }: Context) {
  const authResult = await requireApiPermission("categories");
  if (authResult.error) return authResult.error;
  const { id } = await params;

  const category = await prisma.category.findUnique({ where: { id }, select: { id: true } });
  if (!category) {
    return NextResponse.json({ error: "ক্যাটাগরি খুঁজে পাওয়া যায়নি" }, { status: 404 });
  }
  const attributes = await getCategoryAttributes(id, true);
  return NextResponse.json({ attributes });
}

// POST /api/admin/categories/[id]/attributes — নতুন অ্যাট্রিবিউট (অপশনসহ)
export async function POST(request: Request, { params }: Context) {
  const authResult = await requireApiPermission("categories");
  if (authResult.error) return authResult.error;
  const { id } = await params;

  try {
    const body = await readJsonBody(request);
    const attribute = await saveCategoryAttributeRecord(id, null, body as AttributeInput);
    await logCategoryAudit(authResult.userId, "CREATE", attribute.id, {
      categoryId: id,
      attribute: attribute.displayName,
    });
    return NextResponse.json({ attribute }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
