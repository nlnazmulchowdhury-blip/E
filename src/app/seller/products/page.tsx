import Link from "next/link";
import { Eye, EyeOff, Plus } from "lucide-react";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { resolveSellerProfile } from "@/lib/seller-context";
import { deleteSellerProduct, toggleSellerProductVisibility } from "@/lib/actions/seller";
import { ProductSearch } from "@/components/seller/product-search";
import { formatBDT } from "@/lib/format";
import { stockOf } from "@/lib/inventory";
import { Button } from "@/components/ui/button";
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

export const metadata = { title: "আমার প্রোডাক্ট" };

const STATUS_LABELS: Record<string, string> = {
  PENDING: "অনুমোদন অপেক্ষায়",
  APPROVED: "অনুমোদিত",
  REJECTED: "বাতিল",
  INACTIVE: "লুকানো",
};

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
          <h1 className="text-2xl font-bold">আমার প্রোডাক্ট</h1>
        </div>
        <Button asChild>
          <Link href="/seller/products/new">
            <Plus className="size-4" />
            নতুন প্রোডাক্ট
          </Link>
        </Button>
      </div>

      <div className="mb-4 flex items-center gap-2">
        <ProductSearch initialQ={q} filter={filter} />
        {q && (
          <Link
            href={filter === "all" ? "/seller/products" : `/seller/products?filter=${filter}`}
            className="text-sm text-muted-foreground hover:text-foreground"
          >
            মুছুন
          </Link>
        )}
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        {[
          { key: "all", label: "সব" },
          { key: "approved", label: "অনুমোদিত" },
          { key: "pending", label: "অনুমোদন অপেক্ষায়" },
          { key: "out_of_stock", label: "স্টক শেষ" },
          { key: "rejected", label: "বাতিল" },
          { key: "hidden", label: "লুকানো" },
        ].map((t) => (
          <Link
            key={t.key}
            href={
              t.key === "all"
                ? q
                  ? `/seller/products?q=${encodeURIComponent(q)}`
                  : "/seller/products"
                : q
                  ? `/seller/products?filter=${t.key}&q=${encodeURIComponent(q)}`
                  : `/seller/products?filter=${t.key}`
            }
            className={`rounded-full border px-3 py-1 text-sm transition ${
              filter === t.key
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card hover:bg-muted"
            }`}
          >
            {t.label}
          </Link>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border bg-card p-10 text-center">
          <p className="text-muted-foreground">এই বিভাগে কোনো প্রোডাক্ট নেই</p>
          <Button asChild className="mt-4">
            <Link href="/seller/products/new">
              <Plus className="size-4" />
              প্রথম প্রোডাক্ট যোগ করুন
            </Link>
          </Button>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>প্রোডাক্ট</TableHead>
                <TableHead>ক্যাটাগরি</TableHead>
                <TableHead>দাম</TableHead>
                <TableHead>স্টক</TableHead>
                <TableHead>স্ট্যাটাস</TableHead>
                <TableHead className="text-right">অ্যাকশন</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((p) => (
                <TableRow key={p.id}>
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
                      {STATUS_LABELS[p.status] ?? p.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button asChild size="sm" variant="outline">
                        <Link href={`/seller/products/${p.id}/edit`}>এডিট</Link>
                      </Button>
                      {p.status === "APPROVED" && (
                        <form action={toggleSellerProductVisibility.bind(null, p.id)}>
                          <Button type="submit" size="sm" variant="outline">
                            <EyeOff className="size-4" />
                            লুকাও
                          </Button>
                        </form>
                      )}
                      {p.status === "INACTIVE" && (
                        <form action={toggleSellerProductVisibility.bind(null, p.id)}>
                          <Button type="submit" size="sm" variant="outline">
                            <Eye className="size-4" />
                            দেখাও
                          </Button>
                        </form>
                      )}
                      <form action={deleteSellerProduct.bind(null, p.id)}>
                        <Button type="submit" size="sm" variant="destructive">
                          ডিলিট
                        </Button>
                      </form>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
