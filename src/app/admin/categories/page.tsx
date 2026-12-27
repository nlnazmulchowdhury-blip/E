import { prisma } from "@/lib/prisma";
import { requireAdminOrStaff } from "@/lib/permissions";
import { CategoryForm } from "@/components/admin/category-form";
import { AdminCategoryList, type AdminTreeCategory } from "@/components/admin/category-tree";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export const metadata = { title: "ক্যাটাগরি ম্যানেজমেন্ট" };

export default async function AdminCategoriesPage() {
  await requireAdminOrStaff("categories");

  const [categories, aliveProductCounts] = await Promise.all([
    prisma.category.findMany({
      include: {
        _count: { select: { products: true, children: true, attributes: true } },
      },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    }),
    prisma.product.groupBy({
      by: ["categoryId"],
      where: { deletedAt: null },
      _count: { _all: true },
    }),
  ]);

  const aliveByCategory = new Map(
    aliveProductCounts.map((p) => [p.categoryId, p._count._all])
  );

  const treeItems: AdminTreeCategory[] = categories.map((c) => ({
    id: c.id,
    name: c.name,
    slug: c.slug,
    parentId: c.parentId,
    sortOrder: c.sortOrder,
    isActive: c.isActive,
    imageUrl: c.imageUrl,
    productCount: aliveByCategory.get(c.id) ?? 0,
    productCountAll: c._count.products,
    childCount: c._count.children,
    attributeCount: c._count.attributes,
  }));

  const parentOptions = categories.map((c) => ({
    id: c.id,
    name: c.name,
    parentId: c.parentId,
  }));

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold">ক্যাটাগরি ম্যানেজমেন্ট</h1>
      <div className="grid gap-8 lg:grid-cols-[380px_1fr]">
        <Card className="h-fit">
          <CardHeader>
            <CardTitle className="text-base">নতুন ক্যাটাগরি</CardTitle>
          </CardHeader>
          <CardContent>
            <CategoryForm mode="create" parentOptions={parentOptions} />
          </CardContent>
        </Card>

        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            মোট {categories.length}টি ক্যাটাগরি — যেকোনো ক্যাটাগরিতে ক্লিক করে এডিট ও অ্যাট্রিবিউট ম্যানেজ করুন
          </p>
          <AdminCategoryList categories={treeItems} />
        </div>
      </div>
    </div>
  );
}
