import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Clock3,
  Package,
  ShoppingBag,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { formatBDT } from "@/lib/format";
import {
  ANALYTICS_RANGES,
  getSellerAnalytics,
  parseAnalyticsRange,
} from "@/lib/seller-analytics";
import {
  OrderStatusLegend,
  OrdersStatusChart,
  SalesLineChart,
} from "@/components/seller/analytics-charts";
import { AnalyticsExport } from "@/components/seller/analytics-export";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Analytics" };

export default async function SellerAnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string }>;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const profile = await prisma.sellerProfile.findUnique({
    where: { userId: session.user.id },
    include: { shop: true },
  });
  if (!profile || profile.status !== "APPROVED" || !profile.shop) {
    redirect("/access-denied");
  }

  const sp = (await searchParams) ?? {};
  const range = parseAnalyticsRange(sp.range);
  const analytics = await getSellerAnalytics(profile.id, range);

  const stats = [
    {
      label: "Gross Sales",
      value: formatBDT(analytics.grossSales),
      note: "সব অর্ডারের মোট (বাতিল/রিফান্ড সহ)",
      icon: TrendingUp,
    },
    {
      label: "Net Sales",
      value: formatBDT(analytics.netSales),
      note:
        analytics.deductions > 0
          ? `বাতিল/রিফান্ড বাদে • রিফান্ড ${formatBDT(analytics.deductions)}`
          : "বাতিল/রিফান্ড বাদে",
      icon: Wallet,
    },
    {
      label: "ডেলিভারড আয়",
      value: formatBDT(analytics.deliveredRevenue),
      note: `${analytics.deliveredOrders}টি ডেলিভারড অর্ডার`,
      icon: Clock3,
    },
    {
      label: "পেন্ডিং আয়",
      value: formatBDT(analytics.pendingRevenue),
      note: "ডেলিভারির অপেক্ষায়",
      icon: ShoppingBag,
    },
  ];

  const miniStats = [
    { label: "মোট অর্ডার", value: analytics.totalOrders, icon: ShoppingBag },
    { label: "গড় অর্ডার ভ্যালু", value: formatBDT(analytics.averageOrderValue), icon: Wallet },
    { label: "বিক্রিত পণ্য", value: analytics.productsSold, icon: Package },
    { label: "কাস্টমার", value: analytics.customers, icon: Users },
  ];

  return (
    <>
      <style>{`
        @media print {
          body * { visibility: hidden; }
          #seller-analytics-report, #seller-analytics-report * { visibility: visible; }
          #seller-analytics-report {
            position: absolute;
            inset: 0 auto auto 0;
            width: 100%;
            padding: 0;
          }
          .analytics-no-print { display: none !important; }
          #seller-analytics-report { font-size: 10pt; }
          #seller-analytics-report section,
          #seller-analytics-report .rounded-xl,
          #seller-analytics-report table { break-inside: avoid; page-break-inside: avoid; }
          #seller-analytics-report svg { max-width: 100%; height: auto; }
          #seller-analytics-report * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          @page { size: A4 portrait; margin: 10mm; }
        }
      `}</style>

      <div id="seller-analytics-report" className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold">Analytics</h1>
          </div>
          <AnalyticsExport analytics={analytics} />
        </div>

        <div className="analytics-no-print flex flex-wrap items-center gap-2" aria-label="Filter">
          {ANALYTICS_RANGES.map((option) => (
            <Link
              key={option.value}
              href={`/seller/analytics?range=${option.value}`}
              className={cn(
                "rounded-full border px-3 py-1.5 text-sm font-medium transition-colors",
                range === option.value
                  ? "border-primary bg-primary text-primary-foreground"
                  : "bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground"
              )}
              aria-current={range === option.value ? "page" : undefined}
            >
              {option.label}
            </Link>
          ))}
        </div>

        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">Revenue Statistics</h2>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {stats.map((stat) => (
              <div key={stat.label} className="rounded-xl border bg-card p-4">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <stat.icon className="size-4" />
                  <span className="text-xs font-medium">{stat.label}</span>
                </div>
                <p className="mt-2 text-2xl font-bold">{stat.value}</p>
                <p className="mt-1 text-xs text-muted-foreground">{stat.note}</p>
              </div>
            ))}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {miniStats.map((stat) => (
              <div key={stat.label} className="rounded-xl border bg-card px-4 py-3">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <stat.icon className="size-3.5" />
                  <span className="text-xs">{stat.label}</span>
                </div>
                <p className="mt-1 text-lg font-semibold">{stat.value}</p>
              </div>
            ))}
          </div>
        </section>

        <div className="grid gap-6 xl:grid-cols-2">
          <section className="rounded-xl border bg-card p-4">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-semibold">Total Sales Chart</h2>
                <p className="text-xs text-muted-foreground">
                  প্রতিদিনের Net Sales • দৈনিক গড় {formatBDT(analytics.dailyAverage)}
                </p>
              </div>
              <span className="text-sm font-semibold">{formatBDT(analytics.netSales)}</span>
            </div>
            <SalesLineChart points={analytics.series} />
          </section>

          <section className="rounded-xl border bg-card p-4">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-semibold">Orders Growth</h2>
                <p className="text-xs text-muted-foreground">
                  Pending {analytics.orderStatus.pending} • Processing{" "}
                  {analytics.orderStatus.processing} • Delivered {analytics.orderStatus.delivered}
                </p>
              </div>
              <span className="text-sm font-semibold">{analytics.totalOrders}টি অর্ডার</span>
            </div>
            <div className="mb-1">
              <OrderStatusLegend />
            </div>
            <OrdersStatusChart points={analytics.series} />
          </section>
        </div>

        <section>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-semibold">Best Selling Products</h2>
            </div>
            <span className="text-xs text-muted-foreground">
              {analytics.bestProducts.length}টি পণ্য
            </span>
          </div>

          {analytics.bestProducts.length === 0 ? (
            <p className="rounded-xl border bg-card p-6 text-center text-sm text-muted-foreground">
              এই সময়ে কোনো বিক্রি হয়নি
            </p>
          ) : (
            <div className="overflow-x-auto rounded-xl border bg-card">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Product</TableHead>
                    <TableHead>Price</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Sold</TableHead>
                    <TableHead className="text-right">Revenue</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {analytics.bestProducts.map((product) => (
                    <TableRow key={product.productId}>
                      <TableCell>
                        <div className="flex min-w-48 items-center gap-3">
                          {product.imageUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={product.imageUrl}
                              alt=""
                              className="size-9 rounded-lg object-cover"
                            />
                          ) : (
                            <span className="flex size-9 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                              <Package className="size-4" />
                            </span>
                          )}
                          <span className="max-w-56 truncate font-medium">{product.title}</span>
                        </div>
                      </TableCell>
                      <TableCell>{formatBDT(product.price)}</TableCell>
                      <TableCell>
                        <Badge variant={product.inStock ? "secondary" : "destructive"}>
                          {product.inStock ? "In Stock" : "Out of Stock"}
                        </Badge>
                      </TableCell>
                      <TableCell>{product.quantity} Pcs</TableCell>
                      <TableCell className="text-right font-semibold">
                        {formatBDT(product.revenue)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </section>

        <div className="grid gap-6 xl:grid-cols-2">
          <section className="rounded-xl border bg-card p-4">
            <div className="mb-4">
              <h2 className="font-semibold">Sales by Category</h2>
            </div>

            {analytics.categories.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                এই সময়ে কোনো ক্যাটাগরি বিক্রি নেই
              </p>
            ) : (
              <div className="space-y-4">
                {analytics.categories.map((category) => (
                  <div key={category.name}>
                    <div className="mb-1 flex items-center justify-between gap-3 text-sm">
                      <span className="truncate font-medium">{category.name}</span>
                      <span className="shrink-0 text-muted-foreground">
                        {formatBDT(category.revenue)} • {category.share.toFixed(1)}%
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{ width: `${Math.min(100, Math.max(0, category.share))}%` }}
                      />
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">{category.quantity}টি পণ্য বিক্রি</p>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-xl border bg-card p-4">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-semibold">Conversion Rate</h2>
              </div>
              <span className="text-xs text-muted-foreground">{analytics.rangeLabel}</span>
            </div>

            <div className="flex items-end gap-3">
              <p className="text-4xl font-bold">{analytics.conversionRate.toFixed(1)}%</p>
              <p className="mb-1 text-sm text-muted-foreground">
                {analytics.deliveredOrders} ডেলিভারি / {analytics.totalOrders} অর্ডার
              </p>
            </div>

            <div className="mt-4 h-3 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary"
                style={{ width: `${Math.min(100, Math.max(0, analytics.conversionRate))}%` }}
              />
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-lg bg-muted/50 p-3">
                <p className="text-xs text-muted-foreground">Visitor (অর্ডারকারী কাস্টমার)</p>
                <p className="mt-1 font-semibold">{analytics.customers} জন</p>
              </div>
              <div className="rounded-lg bg-muted/50 p-3">
                <p className="text-xs text-muted-foreground">মোট অর্ডার</p>
                <p className="mt-1 font-semibold">{analytics.totalOrders}টি</p>
              </div>
              <div className="rounded-lg bg-muted/50 p-3">
                <p className="text-xs text-muted-foreground">সফল ডেলিভারি</p>
                <p className="mt-1 font-semibold">{analytics.deliveredOrders}টি</p>
              </div>
              <div className="rounded-lg bg-muted/50 p-3">
                <p className="text-xs text-muted-foreground">প্রতি কাস্টমারে অর্ডার</p>
                <p className="mt-1 font-semibold">{analytics.ordersPerCustomer.toFixed(2)}টি</p>
              </div>
            </div>

            <p className="mt-4 text-xs text-muted-foreground">
              কনভার্সন রেট = সফলভাবে ডেলিভার হওয়া অর্ডার ÷ নির্বাচিত সময়ের মোট অর্ডার। Visitor হলো
              নির্বাচিত সময়ে অর্ডার করা ইউনিক কাস্টমার সংখ্যা — লাইভ সাইট-ভিজিট (পেজ ভিউ) ট্র্যাকিং
              এখনো সংযুক্ত নয়, তাই ব্রাউজার ভিজিটর এখানে দেখানো হয় না।
            </p>
          </section>
        </div>
      </div>
    </>
  );
}
