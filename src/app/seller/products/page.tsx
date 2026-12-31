import Link from "next/link";
import { Eye, EyeOff, Plus } from "lucide-react";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { prisma } from "@/lib/prisma";
import { resolveSellerProfile } from "@/lib/seller-context";
import { deleteSellerProduct, toggleSellerProductVisibility } from "@/lib/actions/seller";
import { ProductSearch } from "@/components/seller/product-search";
import DeleteSellerProductButton from "@/components/seller/delete-seller-product-button";
import { formatBDT } from "@/lib/format";
import { listingQuality } from "@/lib/listing-quality";
import { stockOf } from "@/lib/inventory";
import { Button } from "@/components/ui/button";
import { BulkProductActions } from "@/components/seller/bulk-product-actions";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const t = await getTranslations("SellerProducts");
  return { title: t("title") };
}

export default async function SellerProductsPage({
  searchParams,
}: {
  searchParams?: Promise<{ filter?: string; q?: string }>;
}) {
  const sp = (await searchParams) ?? {};
  const filter = sp.filter ?? "all";
  const q = (sp.q ?? "").trim();

  const session = await auth();
  if (!session?.user) redirect("/login");

  const t = await getTranslations("SellerProducts");
  const locale = (await getLocale()) === "en" ? "en" : "bn";
  const tStatus = await getTranslations("ProductStatus");

  const profile = await resolveSellerProfile(session);
  if (!profile || profile.status !== "APPROVED") redirect("/access-denied");

  const products = await prisma.product.findMany({
    where: { sellerId: profile.id, deletedAt: null },
    include: {
      category: true,
      images: { orderBy: { position: "asc" } },
      inventory: true,
    },
    orderBy: { createdAt: "desc" },
  });

  // সার্চ টেক্সট আগে দেখি — আগে ফিল্টার থাকলে q একেবারে উপেক্ষিত হত
  const needle = q.toLowerCase();
  const filtered = products.filter((p) => {
    if (needle && !p.title.toLowerCase().includes(needle)) return false;
    if (filter === "approved") return p.status === "APPROVED";
    if (filter === "pending") return p.status === "PENDING";
    if (filter === "rejected") return p.status === "REJECTED";
    if (filter === "out_of_stock") return stockOf(p.inventory) <= 0;
    if (filter === "hidden") return p.status === "INACTIVE";
    return true;
  });

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">{t("title")}</h1>
        </div>
        <div className="flex items-center gap-2">
          <Button asChild variant="outline">
            <Link href="/seller/products/bulk-upload">Bulk Upload</Link>
          </Button>
          <Button asChild>
            <Link href="/seller/products/new">
              <Plus className="size-4" />
              {t("newProduct")}
            </Link>
          </Button>
        </div>
      </div>

      <div className="mb-4 flex items-center gap-2">
        <ProductSearch initialQ={q} filter={filter} />
        {q && (
          <Link
            href={filter === "all" ? "/seller/products" : `/seller/products?filter=${filter}`}
            className="text-sm text-muted-foreground hover:text-foreground"
          >
            {t("clearSearch")}
          </Link>
        )}
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        {[
          { key: "all", label: t("all") },
          { key: "approved", label: tStatus("approved") },
          { key: "pending", label: tStatus("pending") },
          { key: "out_of_stock", label: tStatus("outOfStock") },
          { key: "rejected", label: tStatus("rejected") },
          { key: "hidden", label: tStatus("inactive") },
        ].map((f) => (
          <Link
            key={f.key}
            href={
              f.key === "all"
                ? q
                  ? `/seller/products?q=${encodeURIComponent(q)}`
                  : "/seller/products"
                : q
                  ? `/seller/products?filter=${f.key}&q=${encodeURIComponent(q)}`
                  : `/seller/products?filter=${f.key}`
            }
            className={`rounded-full border px-3 py-1 text-sm transition ${
              filter === f.key
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card hover:bg-muted"
            }`}
          >
            {f.label}
          </Link>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border bg-card p-10 text-center">
          <p className="text-muted-foreground">{t("empty")}</p>
          <Button asChild className="mt-4">
            <Link href="/seller/products/new">
              <Plus className="size-4" />
              {t("addFirst")}
            </Link>
          </Button>
        </div>
      ) : (
        <>
          <BulkProductActions />
          <div className="overflow-x-auto rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-8" />
                <TableHead>{t("colProduct")}</TableHead>
                <TableHead>{t("colCategory")}</TableHead>
                <TableHead>{t("colPrice")}</TableHead>
                <TableHead>{t("colStock")}</TableHead>
                <TableHead>{t("colStatus")}</TableHead>
                <TableHead>Quality</TableHead>
                <TableHead className="text-right">{t("colAction")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((p) => (
                <TableRow key={p.id}>
                  <TableCell>
                    <input type="checkbox" className="product-checkbox" value={p.id} />
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={p.images[0]?.url ?? "/placeholder.svg"}
                        alt=""
                        className="size-10 rounded-md border object-cover"
                      />
                      <span className="line-clamp-1 max-w-56 font-medium">{p.title}</span>
                    </div>
                  </TableCell>
                  <TableCell>{p.category.name}</TableCell>
                  <TableCell>{formatBDT(p.price)}</TableCell>
                  <TableCell>{stockOf(p.inventory)}</TableCell>
                  <TableCell>
                    <Badge variant={p.status === "APPROVED" ? "default" : "secondary"}>
                      {tStatus.has(p.status.toLowerCase()) ? tStatus(p.status.toLowerCase()) : p.status}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {(() => {
                      const q = listingQuality(
                        {
                          title: p.title,
                          description: p.description,
                          price: p.price,
                          compareAtPrice: p.compareAtPrice,
                          weight: p.weight,
                          sku: p.sku,
                          colors: p.colors,
                          sizes: p.sizes,
                          images: p.images,
                        },
                        locale
                      );
                      const color =
                        q.score >= 90 ? "text-success" : q.score >= 60 ? "text-warning-hover" : "text-danger";
                      return (
                        <span title={q.tips.join("\n")} className={`font-semibold ${color}`}>
                          {q.score}/100
                        </span>
                      );
                    })()}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button asChild size="sm" variant="outline">
                        <Link href={`/seller/products/${p.id}/edit`}>{t("edit")}</Link>
                      </Button>
                      {p.status === "APPROVED" && (
                        <form action={toggleSellerProductVisibility.bind(null, p.id)}>
                          <Button type="submit" size="sm" variant="outline">
                            <EyeOff className="size-4" />
                            {t("hide")}
                          </Button>
                        </form>
                      )}
                      {p.status === "INACTIVE" && (
                        <form action={toggleSellerProductVisibility.bind(null, p.id)}>
                          <Button type="submit" size="sm" variant="outline">
                            <Eye className="size-4" />
                            {t("show")}
                          </Button>
                        </form>
                      )}
                      <DeleteSellerProductButton
                        action={deleteSellerProduct.bind(null, p.id)}
                        label={t("delete")}
                        confirmMessage={t("deleteConfirm")}
                      />
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        </>
      )}
    </div>
  );
}
