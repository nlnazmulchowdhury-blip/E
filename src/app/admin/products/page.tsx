import { prisma } from "@/lib/prisma";
import { requireAdminOrStaff } from "@/lib/permissions";
import Link from "next/link";
import { Box, Plus, ShoppingCart, Tag } from "lucide-react";
import {
  approveProduct,
  rejectProduct,
  setProductStatus,
  deleteProduct,
} from "@/lib/actions/admin";
import { formatBDT } from "@/lib/format";
import { stockOf, type InventoryRow } from "@/lib/inventory";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  AdminProductsList,
  type AdminProductRow,
  type ProductStatus,
} from "@/components/admin/admin-products-list";

export const dynamic = "force-dynamic";

export const metadata = { title: "প্রোডাক্ট ম্যানেজমেন্ট" };

const PRODUCT_INCLUDE = {
  category: true,
  images: { orderBy: { position: "asc" as const } },
  seller: { include: { shop: true } },
  inventory: true,
};

export default async function AdminProductsPage() {
  await requireAdminOrStaff("products");

  const [pending, all, totalProducts, totalCategories, inventoryRows] =
    await Promise.all([
      prisma.product.findMany({
        where: { status: "PENDING", deletedAt: null },
        include: PRODUCT_INCLUDE,
        orderBy: { createdAt: "asc" },
      }),
      prisma.product.findMany({
        where: { deletedAt: null },
        include: PRODUCT_INCLUDE,
        orderBy: { createdAt: "desc" },
        take: 50,
      }),
      prisma.product.count({ where: { deletedAt: null } }),
      prisma.category.count(),
      prisma.inventory.findMany({
        where: { product: { deletedAt: null } },
        select: { productId: true, variantId: true, stock: true },
      }),
    ]);

  // স্টক সামারি — ভ্যারিয়েন্ট থাকলে ভ্যারিয়েন্ট রো-গুলোর যোগফল, নাহলে বেস রো
  const stockByProduct = new Map<string, InventoryRow[]>();
  for (const row of inventoryRows) {
    const list = stockByProduct.get(row.productId) ?? [];
    list.push({ variantId: row.variantId, stock: row.stock });
    stockByProduct.set(row.productId, list);
  }
  const totalStock = [...stockByProduct.values()].reduce(
    (sum, rows) => sum + stockOf(rows),
    0
  );

  const rows: AdminProductRow[] = all.map((p) => ({
    id: p.id,
    title: p.title,
    image: p.images[0]?.url ?? "/placeholder.svg",
    category: p.category.name,
    price: formatBDT(p.price),
    stock: stockOf(p.inventory),
    status: p.status as ProductStatus,
    setStatus: setProductStatus.bind(null, p.id),
    remove: deleteProduct.bind(null, p.id),
  }));

  const stats = [
    { label: "মোট প্রোডাক্ট", value: `${totalProducts} টি`, icon: Box },
    { label: "মোট ক্যাটাগরি", value: `${totalCategories} টি`, icon: Tag },
    { label: "মোট স্টক", value: `${totalStock.toLocaleString("en-US")}+`, icon: ShoppingCart },
  ];

  return (
    <div>
      <div className="mb-5 flex items-center justify-between gap-3">
        <h1 className="text-xl font-bold sm:text-2xl">প্রোডাক্ট ম্যানেজমেন্ট</h1>
        <Button asChild size="sm">
          <Link href="/admin/products/new">
            <Plus className="size-4" />
            নতুন প্রোডাক্ট
          </Link>
        </Button>
      </div>

      {/* স্টক সামারি */}
      <div className="mb-5 grid grid-cols-3 divide-x divide-[#ede0bd] rounded-2xl border border-[#f4e8c8] bg-[#fdf8e9] px-1 py-3 sm:px-2 sm:py-4">
        {stats.map((stat) => (
          <div key={stat.label} className="flex items-center gap-2 px-2 sm:gap-3 sm:px-4">
            <stat.icon className="size-5 shrink-0 text-[#f5a623] sm:size-7" />
            <div className="min-w-0">
              <p className="truncate text-[10px] leading-tight text-[#8a7a55] sm:text-xs">
                {stat.label}
              </p>
              <p className="text-sm font-bold whitespace-nowrap sm:text-xl">{stat.value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* অনুমোদনের অপেক্ষায় থাকা প্রোডাক্ট */}
      {pending.length > 0 && (
        <div className="mb-5">
          <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold">
            অনুমোদনের অপেক্ষায়
            <Badge variant="destructive">{pending.length}</Badge>
          </h2>
          <div className="space-y-2">
            {pending.map((p) => (
              <div
                key={p.id}
                className="flex flex-wrap items-center gap-3 rounded-xl border bg-card p-3"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={p.images[0]?.url ?? "/placeholder.svg"}
                  alt=""
                  className="size-11 rounded-lg border object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{p.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {p.category.name} • {formatBDT(p.price)} • স্টক: {stockOf(p.inventory)}
                    {p.seller && ` • সেলার: ${p.seller.shop?.name ?? "-"}`}
                  </p>
                </div>
                <div className="flex gap-2">
                  <form action={approveProduct.bind(null, p.id)}>
                    <Button type="submit" size="sm">
                      অনুমোদন
                    </Button>
                  </form>
                  <form action={rejectProduct.bind(null, p.id)}>
                    <Button type="submit" size="sm" variant="destructive">
                      বাতিল
                    </Button>
                  </form>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <AdminProductsList rows={rows} totalCount={totalProducts} />
    </div>
  );
}
