import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiPermission, readJsonBody, apiErrorResponse } from "@/lib/api-auth";
import {
  updateCategoryRecord,
  deleteCategoryRecord,
  logCategoryAudit,
  type CategoryInput,
} from "@/lib/category-service";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

// GET /api/admin/categories/[id] — অ্যাডমিন বিস্তারিত (inactive + লুকানো অ্যাট্রিবিউটসহ)
export async function GET(_request: Request, { params }: Context) {
  const authResult = await requireApiPermission("categories");
  if (authResult.error) return authResult.error;
  const { id } = await params;

  const category = await prisma.category.findUnique({
    where: { id },
    include: {
      attributes: {
        include: { options: { orderBy: [{ sortOrder: "asc" }, { label: "asc" }] } },
        orderBy: [{ sortOrder: "asc" }, { displayName: "asc" }],
      },
      _count: { select: { products: true, children: true } },
    },
  });
  if (!category) {
    return NextResponse.json({ error: "ক্যাটাগরি খুঁজে পাওয়া যায়নি" }, { status: 404 });
  }
  return NextResponse.json({ category });
}

// PATCH /api/admin/categories/[id] — আপডেট (নাম, স্লাগ, প্যারেন্ট, ছবি, sortOrder, isActive)
export async function PATCH(request: Request, { params }: Context) {
  const authResult = await requireApiPermission("categories");
  if (authResult.error) return authResult.error;
  const { id } = await params;

  try {
    const body = await readJsonBody(request);
    const category = await updateCategoryRecord(id, body as Partial<CategoryInput>);
    await logCategoryAudit(authResult.userId, "UPDATE", id, {
      fields: Object.keys(body),
    });
    return NextResponse.json({ category });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

// DELETE /api/admin/categories/[id] — প্রোডাক্ট বা সন্তান থাকলে মুছবে না
export async function DELETE(_request: Request, { params }: Context) {
  const authResult = await requireApiPermission("categories");
  if (authResult.error) return authResult.error;
  const { id } = await params;

  try {
    await deleteCategoryRecord(id);
    await logCategoryAudit(authResult.userId, "DELETE", id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
