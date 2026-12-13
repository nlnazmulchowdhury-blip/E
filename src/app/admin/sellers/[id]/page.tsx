import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Store, Package, Star, ShoppingCart, Wallet } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireAdminOrStaff } from "@/lib/permissions";
import { formatBDT } from "@/lib/format";
import { stockOf, type InventoryRow } from "@/lib/inventory";
import {
  approveSeller,
  suspendSeller,
  reactivateSeller,
} from "@/lib/actions/admin";
import { approveProduct, rejectProduct, setProductStatus, deleteProduct } from "@/lib/actions/admin";
import SellerRejectButton from "@/components/admin/seller-reject-button";
import SellerDeleteButton from "@/components/admin/seller-delete-button";
import { OpenSellerPanelButton } from "@/components/admin/seller-panel-buttons";
import DeleteProductInline from "@/components/admin/delete-product-inline";
import { SellerRateForm } from "@/components/admin/commission-forms";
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

export const metadata = { title: "সেলার ডিটেইল" };

const STATUS_LABELS: Record<string, string> = {
  PENDING: "অনুমোদন অপেক্ষায়",
  APPROVED: "সক্রিয়",
  REJECTED: "বাতিল",
  SUSPENDED: "স্থগিত",
};

const STATUS_VARIANTS: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  PENDING: "secondary",
  APPROVED: "default",
  REJECTED: "destructive",
  SUSPENDED: "outline",
};

const PRODUCT_STATUS_LABELS: Record<string, string> = {
  PENDING: "অনুমোদন অপেক্ষায়",
  APPROVED: "অনুমোদিত",
  REJECTED: "বাতিল",
  INACTIVE: "নিষ্ক্রিয়",
};

const PRODUCT_STATUS_VARIANTS: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  PENDING: "secondary",
  APPROVED: "default",
  REJECTED: "destructive",
  INACTIVE: "outline",
};

export default async function AdminSellerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireAdminOrStaff("sellers");

  const seller = await prisma.sellerProfile.findUnique({
    where: { id },
    include: {
      user: { select: { id: true, name: true, email: true, phone: true, status: true, role: true } },
      shop: true,
      products: {
        where: { deletedAt: null },
        include: {
          category: true,
          images: { orderBy: { position: "asc" }, take: 1 },
          inventory: true,
        },
        orderBy: { createdAt: "desc" },
      },
      _count: { select: { products: true, orderItems: true, withdrawals: true } },
    },
  });

  if (!seller) notFound();

  const isDeleted = seller.deletedAt != null;

  // প্রোডাক্ট স্ট্যাটাস গণনা
  const counts = { PENDING: 0, APPROVED: 0, REJECTED: 0, INACTIVE: 0 } as Record<string, number>;
  for (const p of seller.products) counts[p.status] = (counts[p.status] ?? 0) + 1;
  const totalProducts = seller.products.length;

  // স্টক সামারি
  const stockByProduct = new Map<string, InventoryRow[]>();
  for (const p of seller.products) {
    stockByProduct.set(p.id, p.inventory.map((i) => ({ variantId: i.variantId, stock: i.stock })));
  }
  const outOfStock = seller.products.filter((p) => stockOf(stockByProduct.get(p.id) ?? []) === 0).length;

  // রেটিং সামারি
  const ratingProducts = seller.products.filter((p) => p.ratingCount > 0);
  const totalReviews = ratingProducts.reduce((s, p) => s + p.ratingCount, 0);
  const weightedRating =
    totalReviews > 0
      ? ratingProducts.reduce((s, p) => s + p.ratingAvg * p.ratingCount, 0) / totalReviews
      : 0;

  // অর্ডার সামারি
  const orders = await prisma.order.findMany({
    where: { sellerId: seller.id },
    select: { id: true, status: true, subtotal: true, total: true },
  });
  const orderCount = orders.length;
  const deliveredOrders = orders.filter((o) => o.status === "DELIVERED").length;
  // সাব-অর্ডারে ``total`` ফাঁকা থাকে (শিপিং প্যারেন্টে যায়) — তাই আগে ডেলিভার্ড
  // অর্ডার থাকলেও "আয়" ৳০ দেখাত; সাব-অর্ডারের সঠিক অংক হলো subtotal
  const revenue = orders
    .filter((o) => o.status === "DELIVERED")
    .reduce((s, o) => s + Number(o.subtotal ?? o.total ?? 0), 0);

  // উইথড্র সামারি
  const pendingWithdrawals = await prisma.withdrawal.count({
    where: { sellerId: seller.id, status: "PENDING" },
  });

  return (
    <div>
      <Button asChild variant="ghost" size="sm" className="mb-4">
        <Link href="/admin/sellers">
          <ArrowLeft className="size-4" />
          সেলার লিস্টে ফিরুন
        </Link>
      </Button>

      {/* হেডার */}
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold">{seller.shop?.name ?? "নামহীন শপ"}</h1>
            {isDeleted ? (
              <Badge variant="destructive">ডিলিটেড</Badge>
            ) : (
              <Badge variant={STATUS_VARIANTS[seller.status] ?? "secondary"}>
                {STATUS_LABELS[seller.status] ?? seller.status}
              </Badge>
            )}
          </div>

        </div>

        {/* কন্ট্রোল */}
        <div className="flex flex-wrap justify-end gap-2">
          {/* অ্যাডমিন এই বাটন দিয়ে সেলারের পুরো প্যানেল খুলে সব কিছু ম্যানেজ করতে পারে */}
          {!isDeleted && seller.status === "APPROVED" && (
            <OpenSellerPanelButton sellerId={seller.id} />
          )}
          {isDeleted ? (
            <form action={reactivateSeller.bind(null, seller.id)}>
              <Button type="submit" size="sm" variant="outline">
                পুনরুদ্ধার
              </Button>
            </form>
          ) : (
            <>
              {seller.status === "PENDING" && (
                <>
                  <form action={approveSeller.bind(null, seller.id)}>
                    <Button type="submit" size="sm">
                      অনুমোদন
                    </Button>
                  </form>
                  <SellerRejectButton sellerId={seller.id} />
                </>
              )}
              {seller.status === "APPROVED" && (
                <form action={suspendSeller.bind(null, seller.id)}>
                  <Button type="submit" size="sm" variant="outline">
                    স্থগিত করুন
                  </Button>
                </form>
              )}
              {(seller.status === "REJECTED" || seller.status === "SUSPENDED") && (
                <form action={reactivateSeller.bind(null, seller.id)}>
                  <Button type="submit" size="sm" variant="outline">
                    পুনরায় চালু
                  </Button>
                </form>
              )}
              <SellerDeleteButton sellerId={seller.id} shopName={seller.shop?.name} />
            </>
          )}
        </div>
      </div>

      {/* স্ট্যাট কার্ড */}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard icon={Package} label="মোট প্রোডাক্ট" value={totalProducts} />
        <StatCard icon={Package} label="অনুমোদিত" value={counts.APPROVED} tone="emerald" />
        <StatCard icon={Package} label="অনুমোদন অপেক্ষায়" value={counts.PENDING} tone="amber" />
        <StatCard icon={Package} label="বাতিল" value={counts.REJECTED} tone="red" />
        <StatCard icon={Package} label="নিষ্ক্রিয়" value={counts.INACTIVE} />
        <StatCard icon={Package} label="স্টক শেষ" value={outOfStock} tone="red" />
        <StatCard icon={Star} label="গড় রেটিং" value={weightedRating ? weightedRating.toFixed(1) : "—"} />
        <StatCard icon={Star} label="মোট রিভিউ" value={totalReviews} />
        <StatCard icon={ShoppingCart} label="মোট অর্ডার" value={orderCount} />
        <StatCard icon={ShoppingCart} label="ডেলিভার্ড" value={deliveredOrders} tone="emerald" />
        <StatCard icon={Wallet} label="আয় (ডেলিভার্ড)" value={formatBDT(revenue)} />
        <StatCard icon={Wallet} label="ব্যালেন্স" value={formatBDT(seller.balance)} />
      </div>

      {/* সেলার তথ্য */}
      <div className="mb-6 grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border bg-card p-4">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">মালিক</p>
          <div className="space-y-1 text-sm">
            <p><span className="text-muted-foreground">নাম:</span> {seller.user.name}</p>
            <p><span className="text-muted-foreground">ইমেইল:</span> {seller.user.email}</p>
            <p><span className="text-muted-foreground">মোবাইল:</span> {seller.user.phone ?? "—"}</p>
            <p><span className="text-muted-foreground">অ্যাকাউন্ট স্ট্যাটাস:</span> {seller.user.status}</p>
          </div>
        </div>

        <div className="rounded-xl border bg-card p-4">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">শপ</p>
          <div className="space-y-1 text-sm">
            <p><span className="text-muted-foreground">নাম:</span> {seller.shop?.name ?? "—"}</p>
            <p><span className="text-muted-foreground">স্লাগ:</span> {seller.shop?.slug ?? "—"}</p>
            <p><span className="text-muted-foreground">ঠিকানা:</span> {seller.shop?.address ?? "—"}</p>
            <p><span className="text-muted-foreground">বিবরণ:</span> {seller.shop?.description ?? "—"}</p>
          </div>
        </div>

        <div className="rounded-xl border bg-card p-4">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">পেমেন্ট তথ্য</p>
          <div className="space-y-1 text-sm">
            <p><span className="text-muted-foreground">বিকাশ:</span> {seller.bkashNumber ?? "—"}</p>
            <p><span className="text-muted-foreground">ব্যাংক:</span> {seller.bankName ?? "—"}</p>
            <p><span className="text-muted-foreground">অ্যাকাউন্টধারী:</span> {seller.bankAccountName ?? "—"}</p>
            <p><span className="text-muted-foreground">অ্যাকাউন্ট নম্বর:</span> {seller.bankAccountNo ?? "—"}</p>
          </div>
        </div>

        <div className="rounded-xl border bg-card p-4">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">কমিশন ও পেআউট</p>
          <div className="space-y-2 text-sm">
            <p><span className="text-muted-foreground">বর্তমান কমিশন হার:</span> {Number(seller.commissionRate)}%</p>
            <p><span className="text-muted-foreground">ব্যালেন্স:</span> {formatBDT(seller.balance)}</p>
            <p><span className="text-muted-foreground">পেন্ডিং উইথড্র:</span> {pendingWithdrawals}টি</p>
            <div className="pt-1">
              <SellerRateForm sellerId={seller.id} currentRate={Number(seller.commissionRate)} />
            </div>
          </div>
        </div>
      </div>

      {seller.rejectionReason && (
        <div className="mb-6 rounded-lg border border-destructive/30 bg-destructive/5 p-3">
          <p className="text-xs font-semibold text-destructive">বাতিলের কারণ</p>
          <p className="mt-1 text-sm">{seller.rejectionReason}</p>
        </div>
      )}

      {/* প্রোডাক্ট তালিকা */}
      <div className="overflow-x-auto rounded-xl border bg-card">
        <div className="border-b bg-muted/40 px-4 py-2.5">
          <h2 className="text-sm font-semibold">সেলারের প্রোডাক্ট ({totalProducts}টি)</h2>
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>প্রোডাক্ট</TableHead>
              <TableHead>ক্যাটাগরি</TableHead>
              <TableHead>দাম</TableHead>
              <TableHead>স্টক</TableHead>
              <TableHead>রেটিং</TableHead>
              <TableHead>স্ট্যাটাস</TableHead>
              <TableHead className="text-right">অ্যাকশন</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {seller.products.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="py-10 text-center text-muted-foreground">
                  কোনো প্রোডাক্ট নেই
                </TableCell>
              </TableRow>
            )}
            {seller.products.map((p) => {
              const stock = stockOf(p.inventory.map((i) => ({ variantId: i.variantId, stock: i.stock })));
              return (
                <TableRow key={p.id}>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={p.images[0]?.url ?? "/placeholder.svg"}
                        alt=""
                        className="size-8 shrink-0 rounded border bg-muted object-cover"
                      />
                      <Link href={`/admin/products/${p.id}/edit`} className="truncate text-sm font-medium hover:underline">
                        {p.title}
                      </Link>
                    </div>
                  </TableCell>
                  <TableCell className="text-sm">{p.category.name}</TableCell>
                  <TableCell className="text-sm">{formatBDT(p.price)}</TableCell>
                  <TableCell className="text-sm tabular-nums">{stock}</TableCell>
                  <TableCell className="text-sm">
                    {p.ratingCount > 0 ? `${p.ratingAvg.toFixed(1)} (${p.ratingCount})` : "—"}
                  </TableCell>
                  <TableCell>
                    <Badge variant={PRODUCT_STATUS_VARIANTS[p.status] ?? "secondary"}>
                      {PRODUCT_STATUS_LABELS[p.status] ?? p.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      {p.status !== "APPROVED" && (
                        <form action={approveProduct.bind(null, p.id)}>
                          <Button type="submit" size="sm" className="h-7 px-2 text-xs">
                            অনুমোদন
                          </Button>
                        </form>
                      )}
                      {p.status !== "REJECTED" && (
                        <form action={rejectProduct.bind(null, p.id)}>
                          <Button type="submit" size="sm" variant="outline" className="h-7 px-2 text-xs text-destructive">
                            বাতিল
                          </Button>
                        </form>
                      )}
                      {p.status !== "INACTIVE" && (
                        <form action={setProductStatus.bind(null, p.id, "INACTIVE")}>
                          <Button type="submit" size="sm" variant="ghost" className="h-7 px-2 text-xs">
                            নিষ্ক্রিয়
                          </Button>
                        </form>
                      )}
                      <DeleteProductInline action={deleteProduct.bind(null, p.id)} />
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: React.ComponentType<{ className?: string }>;
  value: string | number;
  label: string;
  tone?: "emerald" | "amber" | "red";
}) {
  const toneClass =
    tone === "emerald"
      ? "text-emerald-600"
      : tone === "amber"
      ? "text-amber-600"
      : tone === "red"
      ? "text-destructive"
      : "text-foreground";
  return (
    <div className="rounded-xl border bg-card px-3 py-3">
      <div className="flex items-center gap-2">
        <Icon className="size-4 text-muted-foreground" />
        <p className="truncate text-[11px] font-medium text-muted-foreground">{label}</p>
      </div>
      <p className={`mt-1 text-lg font-semibold tabular-nums ${toneClass}`}>{value}</p>
    </div>
  );
}
