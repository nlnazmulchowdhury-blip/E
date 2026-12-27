import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireAdminOrStaff } from "@/lib/permissions";
import { CategoryForm } from "@/components/admin/category-form";
import { AttributeManager, type AdminAttributeRow } from "@/components/admin/attribute-manager";
import { DeleteCategoryButton } from "@/components/admin/category-tree";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export const metadata = { title: "ক্যাটাগরি এডিট" };

export default async function AdminEditCategoryPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await requireAdminOrStaff("categories");

  const [category, allCategories] = await Promise.all([
    prisma.category.findUnique({
      where: { id },
      include: {
        attributes: {
          include: { options: { orderBy: [{ sortOrder: "asc" }, { label: "asc" }] } },
          orderBy: [{ sortOrder: "asc" }, { displayName: "asc" }],
        },
        _count: { select: { products: true, children: true } },
      },
    }),
    prisma.category.findMany({
      select: { id: true, name: true, parentId: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    }),
  ]);

  if (!category) notFound();

  const parentOptions = allCategories.filter((c) => c.id !== id);

  const attributes: AdminAttributeRow[] = category.attributes.map((a) => ({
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
  }));

  const canDelete = category._count.children === 0 && category._count.products === 0;

  return (
    <div className="mx-auto max-w-3xl">
      <Button asChild variant="ghost" size="sm" className="mb-4 -ml-2">
        <Link href="/admin/categories">
          <ArrowLeft className="size-4" />
          ক্যাটাগরি তালিকায় ফিরুন
        </Link>
      </Button>

      <div className="mb-6 flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold">ক্যাটাগরি এডিট</h1>
        <Badge variant={category.isActive ? "secondary" : "outline"}>
          {category.isActive ? "চালু" : "নিষ্ক্রিয়"}
        </Badge>
        <span className="text-xs text-muted-foreground">/{category.slug}</span>
      </div>

      <div className="space-y-8">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">ক্যাটাগরির তথ্য</CardTitle>
          </CardHeader>
          <CardContent>
            <CategoryForm
              mode="edit"
              category={{
                id: category.id,
                name: category.name,
                slug: category.slug,
                description: category.description,
                imageUrl: category.imageUrl,
                parentId: category.parentId,
                sortOrder: category.sortOrder,
                isActive: category.isActive,
              }}
              parentOptions={parentOptions}
            />
          </CardContent>
        </Card>

        <AttributeManager categoryId={category.id} attributes={attributes} />

        <div className="flex items-center justify-between rounded-xl border border-destructive/30 bg-destructive/5 p-4">
          <div>
            <p className="text-sm font-medium">ক্যাটাগরি মুছে ফেলুন</p>
            <p className="text-xs text-muted-foreground">
              {canDelete
                ? "এই ক্যাটাগরিতে কোনো প্রোডাক্ট বা সাব-ক্যাটাগরি নেই"
                : "প্রোডাক্ট বা সাব-ক্যাটাগরি থাকা অবস্থায় মুছা যাবে না"}
            </p>
          </div>
          <DeleteCategoryButton
            id={category.id}
            disabled={!canDelete}
            reason="প্রোডাক্ট বা সাব-ক্যাটাগরি আছে"
            redirectTo="/admin/categories"
          />
        </div>
      </div>
    </div>
  );
}
