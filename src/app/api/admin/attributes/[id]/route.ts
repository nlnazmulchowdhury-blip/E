import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiPermission, readJsonBody, apiErrorResponse } from "@/lib/api-auth";
import {
  saveCategoryAttributeRecord,
  deleteCategoryAttributeRecord,
  logCategoryAudit,
  type AttributeInput,
} from "@/lib/category-service";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

// PATCH /api/admin/attributes/[id] — অ্যাট্রিবিউট ও তার অপশন আপডেট
export async function PATCH(request: Request, { params }: Context) {
  const authResult = await requireApiPermission("categories");
  if (authResult.error) return authResult.error;
  const { id } = await params;

  try {
    const existing = await prisma.categoryAttribute.findUnique({
      where: { id },
      select: { categoryId: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "অ্যাট্রিবিউট খুঁজে পাওয়া যায়নি" }, { status: 404 });
    }
    const body = await readJsonBody(request);
    const attribute = await saveCategoryAttributeRecord(
      existing.categoryId,
      id,
      body as AttributeInput
    );
    await logCategoryAudit(authResult.userId, "UPDATE", id, {
      categoryId: existing.categoryId,
      attribute: attribute.displayName,
    });
    return NextResponse.json({ attribute });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

// DELETE /api/admin/attributes/[id]
export async function DELETE(_request: Request, { params }: Context) {
  const authResult = await requireApiPermission("categories");
  if (authResult.error) return authResult.error;
  const { id } = await params;

  try {
    await deleteCategoryAttributeRecord(id);
    await logCategoryAudit(authResult.userId, "DELETE", id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
