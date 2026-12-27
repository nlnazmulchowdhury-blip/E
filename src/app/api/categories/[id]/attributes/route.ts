import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/auth";
import { hasPermission } from "@/lib/permissions";
import { getActiveCategories, getCategoryAttributes } from "@/lib/category-service";

export const dynamic = "force-dynamic";

// GET /api/categories/[id]/attributes — ক্যাটাগরির অ্যাট্রিবিউট (ডিফল্ট: শুধু দৃশ্যমান; includeHidden=1 অ্যাডমিন)
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const url = new URL(request.url);
  let includeHidden = url.searchParams.get("includeHidden") === "1";
  if (includeHidden) {
    const session = await auth();
    includeHidden = Boolean(session?.user?.id && hasPermission(session.user, "categories"));
    if (!includeHidden) {
      return NextResponse.json({ error: "অনুমতি নেই" }, { status: 403 });
    }
  }

  // পাবলিক রিকোয়েস্টে inactive ক্যাটাগরি দেখানো যাবে না
  if (!includeHidden) {
    const exists = await prisma.category.findUnique({
      where: { id },
      select: { id: true, isActive: true },
    });
    if (!exists || !exists.isActive) {
      return NextResponse.json({ error: "ক্যাটাগরি খুঁজে পাওয়া যায়নি" }, { status: 404 });
    }
    // প্যারেন্ট inactive হলে সেটিও বাদ
    const active = await getActiveCategories();
    if (!active.some((c) => c.id === id)) {
      return NextResponse.json({ error: "ক্যাটাগরি খুঁজে পাওয়া যায়নি" }, { status: 404 });
    }
  }

  const attributes = await getCategoryAttributes(id, includeHidden);
  return NextResponse.json({
    attributes: attributes.map((a) => ({
      id: a.id,
      name: a.name,
      displayName: a.displayName,
      inputType: a.inputType,
      isRequired: a.isRequired,
      isFilterable: a.isFilterable,
      isVisible: a.isVisible,
      defaultValue: a.defaultValue,
      validationConfig: a.validationConfig,
      sortOrder: a.sortOrder,
      options: a.options.map((o) => ({
        id: o.id,
        label: o.label,
        value: o.value,
        sortOrder: o.sortOrder,
      })),
    })),
  });
}
