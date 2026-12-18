import Link from "next/link";
import { requireAdminOrStaff } from "@/lib/permissions";
import {
  getCustomerStats,
  getCustomers,
  getCustomerSettings,
} from "@/lib/actions/admin-customers";
import { formatBDT } from "@/lib/format";
import { formatDate } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Users, UserPlus, Star, ShieldAlert } from "lucide-react";
import CustomersToolbar from "@/components/admin/customers-toolbar";
import CustomersPagination from "@/components/admin/customers-pagination";

export const dynamic = "force-dynamic";
export const metadata = { title: "কাস্টমার ম্যানেজমেন্ট" };

const TYPE_LABELS: Record<string, string> = {
  NEW: "নতুন",
  REGULAR: "রেগুলার",
  VIP: "VIP",
};
const TYPE_VARIANTS: Record<string, "default" | "secondary" | "outline"> = {
  NEW: "secondary",
  REGULAR: "outline",
  VIP: "default",
};

export default async function AdminCustomersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdminOrStaff("customers");
  const sp = await searchParams;
  const get = (k: string) => (Array.isArray(sp[k]) ? sp[k]?.[0] : sp[k]) ?? "";

  const page = Number(get("page") || "1");
  const pageSize = Number(get("pageSize") || "20");
  const search = get("q");
  const filter = get("filter") || "ALL";
  const sortBy = get("sort") || "NEWEST";
  const regFrom = get("regFrom");
  const regTo = get("regTo");
  const ordersMin = get("ordersMin") ? Number(get("ordersMin")) : undefined;
  const ordersMax = get("ordersMax") ? Number(get("ordersMax")) : undefined;
  const spendMin = get("spendMin") ? Number(get("spendMin")) : undefined;
  const spendMax = get("spendMax") ? Number(get("spendMax")) : undefined;
  const activeFrom = get("activeFrom");
  const activeTo = get("activeTo");

  const [stats, result, settings] = await Promise.all([
    getCustomerStats(),
    getCustomers({
      page,
      pageSize,
      search,
      filter,
      sortBy,
      regFrom: regFrom || undefined,
      regTo: regTo || undefined,
      ordersMin,
      ordersMax,
      spendMin,
      spendMax,
      activeFrom: activeFrom || undefined,
      activeTo: activeTo || undefined,
    }),
    getCustomerSettings(),
  ]);

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">কাস্টমার ম্যানেজমেন্ট</h1>
          <p className="text-sm text-muted-foreground">
            কাস্টমার অ্যাকাউন্ট, রিস্ক, ব্লক/আনব্লক ও সেটিংস পরিচালনা করুন
          </p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href="/admin/customers/settings">কাস্টমার সেটিংস</Link>
        </Button>
      </div>

      {/* Stats cards */}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard icon={UserPlus} label="নতুন কাস্টমার" value={stats.newCustomers} />
        <StatCard icon={Users} label="রেগুলার কাস্টমার" value={stats.regularCustomers} />
        <StatCard icon={Star} label="VIP কাস্টমার" value={stats.vipCustomers} tone="amber" />
        <StatCard icon={ShieldAlert} label="রিস্ক / ফ্রড" value={stats.riskCustomers} tone="red" />
      </div>

      <CustomersToolbar
        initial={{
          q: search,
          filter,
          sort: sortBy,
          regFrom,
          regTo,
          ordersMin: ordersMin?.toString() ?? "",
          ordersMax: ordersMax?.toString() ?? "",
          spendMin: spendMin?.toString() ?? "",
          spendMax: spendMax?.toString() ?? "",
          activeFrom,
          activeTo,
        }}
      />

      <div className="overflow-x-auto rounded-xl border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>#</TableHead>
              <TableHead>কাস্টমার</TableHead>
              <TableHead>ইমেইল</TableHead>
              <TableHead>ফোন</TableHead>
              <TableHead>IP Address</TableHead>
              <TableHead>ডিভাইস</TableHead>
              <TableHead>স্ট্যাটাস</TableHead>
              <TableHead>অর্ডার</TableHead>
              <TableHead>মোট কেনাকাটা</TableHead>
              <TableHead>টাইপ</TableHead>
              <TableHead>রেজিস্টার্ড</TableHead>
              <TableHead>শেষ সক্রিয়</TableHead>
              <TableHead className="text-right">অ্যাকশন</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {result.rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={13} className="py-10 text-center text-muted-foreground">
                  কোনো কাস্টমার পাওয়া যায়নি
                </TableCell>
              </TableRow>
            )}
            {result.rows.map((c, idx) => (
              <TableRow key={c.id}>
                <TableCell className="text-xs text-muted-foreground">{(result.page - 1) * result.pageSize + idx + 1}</TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={c.avatarUrl ?? "/placeholder.svg"}
                      alt=""
                      className="size-8 shrink-0 rounded-full border bg-muted object-cover"
                    />
                    <div>
                      <Link href={`/admin/customers/${c.id}`} className="font-medium hover:underline">
                        {c.name}
                      </Link>
                      {c.riskLevel && (
                        <Badge variant="destructive" className="ml-1 text-[10px]">
                          {c.riskLevel}
                        </Badge>
                      )}
                    </div>
                  </div>
                </TableCell>
                <TableCell className="text-xs">{c.email}</TableCell>
                <TableCell className="text-xs">{c.phone ?? "—"}</TableCell>
                <TableCell className="text-xs font-mono">{c.ipAddress ?? "—"}</TableCell>
                <TableCell className="max-w-32 truncate text-xs">{c.deviceInfo ?? "—"}</TableCell>
                <TableCell>
                  {c.status === "SUSPENDED" ? (
                    <Badge variant="destructive">ব্লকড</Badge>
                  ) : (
                    <Badge variant="outline">সক্রিয়</Badge>
                  )}
                </TableCell>
                <TableCell>
                  <Badge variant="secondary">{c.totalOrders}</Badge>
                </TableCell>
                <TableCell className="text-sm">{formatBDT(c.totalPurchaseAmount)}</TableCell>
                <TableCell>
                  <Badge variant={TYPE_VARIANTS[c.customerType] ?? "outline"}>
                    {TYPE_LABELS[c.customerType] ?? c.customerType}
                  </Badge>
                </TableCell>
                <TableCell className="text-xs">{formatDate(c.createdAt)}</TableCell>
                <TableCell className="text-xs">{c.lastActive ? formatDate(c.lastActive) : "—"}</TableCell>
                <TableCell className="text-right">
                  <Button asChild size="sm" variant="outline">
                    <Link href={`/admin/customers/${c.id}`}>বিস্তারিত</Link>
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <CustomersPagination page={result.page} pageSize={result.pageSize} total={result.total} />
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
    tone === "emerald" ? "text-emerald-600" : tone === "amber" ? "text-amber-600" : tone === "red" ? "text-destructive" : "text-foreground";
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
