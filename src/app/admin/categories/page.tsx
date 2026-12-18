import { prisma } from "@/lib/prisma";
import { requireAdminOrStaff } from "@/lib/permissions";
import { createCategory, deleteCategory } from "@/lib/actions/admin";
import { CategoryForm } from "@/components/admin/category-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export const dynamic = "force-dynamic";

export const metadata = { title: "ক্যাটাগরি ম্যানেজমেন্ট" };

export default async function AdminCategoriesPage() {
  await requireAdminOrStaff("categories");

  const [categories, aliveProductCounts] = await Promise.all([
    prisma.category.findMany({
      include: {
        parent: { select: { id: true, name: true, parentId: true } },
        // _count.products-এ সফ্ট-ডিলিট প্রোডাক্টও থাকে — সেটা ডিলিট গার্ডে লাগে
        _count: { select: { products: true, children: true } },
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

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold">ক্যাটাগরি ম্যানেজমেন্ট</h1>
      <div className="grid gap-8 lg:grid-cols-[380px_1fr]">
        <Card className="h-fit">
          <CardHeader>
            <CardTitle className="text-base">নতুন ক্যাটাগরি</CardTitle>
          </CardHeader>
          <CardContent>
            <CategoryForm parentOptions={categories} />
          </CardContent>
        </Card>

        <div className="space-y-3">
          {categories.map((c) => (
            <div
              key={c.id}
              className="flex items-center justify-between rounded-xl border bg-card p-4"
            >
              <div>
                <p className="font-medium">
                  {c.name}
                  {c.parent && (
                    <Badge variant="secondary" className="ml-2">
                      {c.parent.parentId ? "উপ-শ্রেণি" : "শ্রেণি"}: {c.parent.name}
                    </Badge>
                  )}
                </p>
                <p className="text-xs text-muted-foreground">
                  {aliveByCategory.get(c.id) ?? 0} প্রোডাক্ট • {c._count.children} সাব-ক্যাটাগরি
                </p>
              </div>
              {c._count.products === 0 && c._count.children === 0 ? (
                <form action={deleteCategory.bind(null, c.id)}>
                  <Button type="submit" variant="ghost" size="sm" className="text-destructive">
                    মুছুন
                  </Button>
                </form>
              ) : (
                <span
                  className="text-xs text-muted-foreground"
                  title="প্রথমে এই ক্যাটাগরির প্রোডাক্ট ও সাব-ক্যাটাগরি সরান"
                >
                  মুছা যাবে না
                </span>
              )}
            </div>
          ))}
          {categories.length === 0 && (
            <p className="rounded-xl border bg-card p-8 text-center text-sm text-muted-foreground">
              এখনো কোনো ক্যাটাগরি নেই
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
