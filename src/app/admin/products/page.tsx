import { prisma } from "@/lib/prisma";
import { requireAdminOrStaff } from "@/lib/permissions";
import Link from "next/link";
import { Plus, Store } from "lucide-react";
import {
  approveProduct,
  rejectProduct,
  setProductStatus,
  deleteProduct,
} from "@/lib/actions/admin";
import { formatBDT } from "@/lib/format";
import { stockOf, type InventoryRow } from "@/lib/inventory";
import { Button } from "@/components/ui/button";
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
      // কোনো take নেই: তালিকায় ক্লায়েন্ট-সাইড সার্চ, তাই ৫০-এ ক্যাপ থাকলে
      // পুরোনো প্রোডাক্ট খুঁজেই পাওয়া যেত না (অথচ হেডারে সেগুলোও গোনা হতো)
      prisma.product.findMany({
        where: { deletedAt: null },
        include: PRODUCT_INCLUDE,
        orderBy: { createdAt: "desc" },
        take: 20,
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
  }));

  const stats = [
    { label: "মোট প্রোডাক্ট", value: totalProducts.toLocaleString("en-US"), unit: "টি" },
    { label: "ক্যাটাগরি", value: totalCategories.toLocaleString("en-US"), unit: "টি" },
    { label: "মোট স্টক", value: totalStock.toLocaleString("en-US"), unit: "+" },
  ];

  return (
    <div>
      {/* ফোনে বাটনটা উপরের অ্যাডমিন নেভ-বারের ডান পাশে বসে, ডেস্কটপে এই রো-তে ডানে থাকে */}
      <div className="mb-5 flex items-center justify-end max-md:fixed max-md:top-14 max-md:right-4 max-md:z-50 max-md:mb-0 max-md:h-12">
        <Button asChild size="sm" className="shrink-0">
          <Link href="/admin/products/new">
            <Plus className="size-4" />
            নতুন প্রোডাক্ট
          </Link>
        </Button>
      </div>

      {/* স্টক সামারি */}
      <div className="mb-5 grid grid-cols-3 divide-x divide-border rounded-xl border bg-card">
        {stats.map((stat) => (
          <div key={stat.label} className="min-w-0 px-3 py-3 sm:px-5 sm:py-4">
            <p className="truncate text-[11px] font-medium text-muted-foreground sm:text-xs">
              {stat.label}
            </p>
            <p className="mt-1 flex items-baseline gap-1">
              <span className="text-lg leading-none font-semibold tabular-nums sm:text-2xl">
                {stat.value}
              </span>
              <span className="text-[11px] font-medium text-muted-foreground">
                {stat.unit}
              </span>
            </p>
          </div>
        ))}
      </div>

      {/* অনুমোদনের অপেক্ষায় থাকা প্রোডাক্ট */}
      {pending.length > 0 && (
        <section className="mb-5 overflow-hidden rounded-xl border bg-card">
          <header className="flex items-center justify-between gap-3 border-b bg-muted/40 px-4 py-2.5">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold">অনুমোদনের অপেক্ষায়</h2>
              <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-semibold text-amber-800 tabular-nums">
                {pending.length}
              </span>
            </div>
            <span className="hidden text-[11px] text-muted-foreground sm:block">
              নতুন প্রোডাক্ট পর্যালোচনা করুন
            </span>
          </header>
          <div className="divide-y">
            {pending.map((p) => (
              <div key={p.id} className="flex flex-wrap items-center gap-3 px-3 py-3 sm:px-4">
                <Link
                  href={`/products/${p.slug}`}
                  prefetch={false}
                  className="flex min-w-0 flex-1 items-center gap-3 rounded-md transition-colors hover:bg-muted/50"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={p.images[0]?.url ?? "/placeholder.svg"}
                    alt=""
                    className="size-10 shrink-0 rounded-md border bg-muted object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium hover:text-primary">{p.title}</p>
                    <p className="mt-0.5 truncate text-[11px] text-muted-foreground sm:text-xs">
                      {p.category.name} · {formatBDT(p.price)} · স্টক: {stockOf(p.inventory)}
                      {p.seller && (
                        <>
                          <span className="mx-1">·</span>
                          <Store className="mr-0.5 inline size-3 align-[-2px]" />
                          {p.seller.shop?.name ?? "-"}
                        </>
                      )}
                    </p>
                  </div>
                </Link>
                <div className="flex shrink-0 gap-2">
                  <form action={approveProduct.bind(null, p.id)}>
                    <Button type="submit" size="sm" className="h-8 px-3">
                      অনুমোদন
                    </Button>
                  </form>
                  <form action={rejectProduct.bind(null, p.id)}>
                    <Button
                      type="submit"
                      size="sm"
                      variant="outline"
                      className="h-8 px-3 text-destructive hover:bg-destructive/5 hover:text-destructive"
                    >
                      বাতিল
                    </Button>
                  </form>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <AdminProductsList rows={rows} hasMore={rows.length < totalProducts} />
    </div>
  );
}
