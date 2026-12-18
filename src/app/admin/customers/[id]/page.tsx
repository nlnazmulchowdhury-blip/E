import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, User, ShoppingCart, MapPin, Shield, FileText } from "lucide-react";
import { requireAdminOrStaff } from "@/lib/permissions";
import { getCustomerDetail } from "@/lib/actions/admin-customers";
import { formatBDT } from "@/lib/format";
import { formatDate } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import CustomerActions from "@/components/admin/customer-actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "কাস্টমার ডিটেইল" };

const ORDER_STATUS_LABELS: Record<string, string> = {
  PENDING: "পেন্ডিং",
  CONFIRMED: "কনফার্মড",
  PROCESSING: "প্রসেসিং",
  PACKED: "প্যাকড",
  SHIPPED: "শিপড",
  DELIVERED: "ডেলিভার্ড",
  CANCELLED: "বাতিল",
  RETURNED: "রিটার্নড",
  REFUNDED: "রিফান্ডেড",
};

export default async function AdminCustomerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireAdminOrStaff("customers");

  let detail;
  try {
    detail = await getCustomerDetail(id);
  } catch {
    notFound();
  }
  if (!detail) notFound();

  const { user, orders, stats, customerType } = detail;

  return (
    <div>
      <Button asChild variant="ghost" size="sm" className="mb-4">
        <Link href="/admin/customers">
          <ArrowLeft className="size-4" />
          কাস্টমার লিস্টে ফিরুন
        </Link>
      </Button>

      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={user.avatarUrl ?? "/placeholder.svg"}
            alt=""
            className="size-12 rounded-full border bg-muted object-cover"
          />
          <div>
            <h1 className="text-2xl font-bold">{user.name}</h1>
            <p className="text-sm text-muted-foreground">{user.email}</p>
            <div className="mt-1 flex gap-2">
              <Badge variant={user.status === "SUSPENDED" ? "destructive" : "outline"}>
                {user.status === "SUSPENDED" ? "ব্লকড" : "সক্রিয়"}
              </Badge>
              <Badge variant="secondary">{customerType}</Badge>
              {user.riskLevel && <Badge variant="destructive">{user.riskLevel}</Badge>}
            </div>
          </div>
        </div>
        <CustomerActions customerId={user.id} status={user.status} riskLevel={user.riskLevel} />
      </div>

      {/* Personal Information */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <User className="size-4" /> Personal Information
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-2 text-sm md:grid-cols-2">
          <p><span className="text-muted-foreground">Customer ID:</span> {user.id}</p>
          <p><span className="text-muted-foreground">Name:</span> {user.name}</p>
          <p><span className="text-muted-foreground">Email:</span> {user.email} {user.emailVerified ? "✓" : "(unverified)"}</p>
          <p><span className="text-muted-foreground">Phone:</span> {user.phone ?? "—"} {user.phoneVerified ? "✓" : ""}</p>
          <p><span className="text-muted-foreground">Account Created:</span> {formatDate(user.createdAt)}</p>
          <p><span className="text-muted-foreground">Last Login:</span> {user.lastLoginAt ? formatDate(user.lastLoginAt) : "—"}</p>
          <p><span className="text-muted-foreground">Status:</span> {user.status}</p>
          <p><span className="text-muted-foreground">Risk Level:</span> {user.riskLevel ?? "None"}</p>
        </CardContent>
      </Card>

      {/* Customer Activity */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShoppingCart className="size-4" /> Customer Activity
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-2 text-sm md:grid-cols-3">
          <p><span className="text-muted-foreground">Total Orders:</span> {stats.totalOrders}</p>
          <p><span className="text-muted-foreground">Successful:</span> {stats.successfulOrders}</p>
          <p><span className="text-muted-foreground">Cancelled:</span> {stats.cancelledOrders}</p>
          <p><span className="text-muted-foreground">Returned:</span> {stats.returnedOrders}</p>
          <p><span className="text-muted-foreground">Total Purchase:</span> {formatBDT(stats.totalSpend)}</p>
          <p><span className="text-muted-foreground">Avg Order Value:</span> {formatBDT(stats.avgOrderValue)}</p>
          <p><span className="text-muted-foreground">Last Order:</span> {stats.lastOrderDate ? formatDate(stats.lastOrderDate) : "—"}</p>
        </CardContent>
      </Card>

      {/* Device / Login history */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="text-base">Device Information & Login History</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="mb-3">
            <p className="text-xs font-semibold uppercase text-muted-foreground">Devices</p>
            {user.customerDevices.length === 0 && <p className="text-sm text-muted-foreground">কোনো ডিভাইস তথ্য নেই</p>}
            {user.customerDevices.map((d) => (
              <div key={d.id} className="mt-1 rounded border p-2 text-xs">
                <p>{d.deviceInfo ?? d.userAgent ?? "Unknown device"}</p>
                <p className="text-muted-foreground">IP: {d.ipAddress ?? "—"} • Last seen: {formatDate(d.lastSeenAt)}</p>
              </div>
            ))}
          </div>
          <div>
            <p className="text-xs font-semibold uppercase text-muted-foreground">Login History</p>
            {user.customerActivities.length === 0 && <p className="text-sm text-muted-foreground">কোনো অ্যাক্টিভিটি নেই</p>}
            <ul className="mt-1 space-y-1 text-xs">
              {user.customerActivities.map((a) => (
                <li key={a.id} className="flex justify-between rounded border px-2 py-1">
                  <span>{a.type}</span>
                  <span className="text-muted-foreground">{a.ipAddress ?? "—"} • {formatDate(a.createdAt)}</span>
                </li>
              ))}
            </ul>
          </div>
        </CardContent>
      </Card>

      {/* Order History */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="text-base">Order History</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Order ID</TableHead>
                <TableHead>তারিখ</TableHead>
                <TableHead>পরিমাণ</TableHead>
                <TableHead>পেমেন্ট</TableHead>
                <TableHead>পেমেন্ট স্ট্যাটাস</TableHead>
                <TableHead>ডেলিভারি</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {orders.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="py-6 text-center text-muted-foreground">কোনো অর্ডার নেই</TableCell>
                </TableRow>
              )}
              {orders.map((o) => (
                <TableRow key={o.id}>
                  <TableCell className="text-xs font-mono">{o.orderNumber}</TableCell>
                  <TableCell className="text-xs">{formatDate(o.createdAt)}</TableCell>
                  <TableCell className="text-xs">{formatBDT(o.total ?? o.subtotal)}</TableCell>
                  <TableCell className="text-xs">{o.paymentMethod ?? "—"}</TableCell>
                  <TableCell className="text-xs">{o.paymentStatus}</TableCell>
                  <TableCell className="text-xs">{ORDER_STATUS_LABELS[o.status] ?? o.status}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Address Book */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <MapPin className="size-4" /> Address Book
          </CardTitle>
        </CardHeader>
        <CardContent>
          {user.addresses.length === 0 && <p className="text-sm text-muted-foreground">কোনো ঠিকানা নেই</p>}
          <div className="grid gap-2 md:grid-cols-2">
            {user.addresses.map((a) => (
              <div key={a.id} className="rounded border p-3 text-sm">
                <p className="font-medium">{a.fullName} {a.isDefault && <Badge variant="outline" className="ml-1 text-[10px]">Default</Badge>}</p>
                <p className="text-xs text-muted-foreground">{a.addressLine}</p>
                <p className="text-xs text-muted-foreground">{a.thana}, {a.district}, {a.division} {a.postalCode ?? ""}</p>
                <p className="text-xs text-muted-foreground">Phone: {a.phone}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Risk Information */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Shield className="size-4" /> Customer Risk Information
          </CardTitle>
        </CardHeader>
        <CardContent>
          {user.customerRisks.length === 0 && <p className="text-sm text-muted-foreground">কোনো রিস্ক রেকর্ড নেই</p>}
          <ul className="space-y-2">
            {user.customerRisks.map((r) => (
              <li key={r.id} className="rounded border p-3 text-sm">
                <div className="flex items-center gap-2">
                  <Badge variant="destructive">{r.riskLevel}</Badge>
                  {r.resolved && <Badge variant="outline">Resolved</Badge>}
                </div>
                <p className="mt-1 text-xs">Reasons: {Array.isArray(r.reasons) ? (r.reasons as string[]).join(", ") : String(r.reasons)}</p>
                {r.note && <p className="text-xs text-muted-foreground">Note: {r.note}</p>}
                <p className="text-xs text-muted-foreground">{formatDate(r.createdAt)}</p>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      {/* Admin Notes */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <FileText className="size-4" /> Admin Notes
          </CardTitle>
        </CardHeader>
        <CardContent>
          {user.customerAdminNotes.length === 0 && <p className="text-sm text-muted-foreground">কোনো নোট নেই</p>}
          <ul className="space-y-2">
            {user.customerAdminNotes.map((n) => (
              <li key={n.id} className="rounded border p-3 text-sm">
                <p>{n.note}</p>
                <p className="text-xs text-muted-foreground">{n.admin.name} • {formatDate(n.createdAt)}</p>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      {/* Block History */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Block/Unblock History</CardTitle>
        </CardHeader>
        <CardContent>
          {user.customerBlockHistory.length === 0 && <p className="text-sm text-muted-foreground">কোনো হিস্ট্রি নেই</p>}
          <ul className="space-y-2">
            {user.customerBlockHistory.map((b) => (
              <li key={b.id} className="rounded border p-3 text-sm">
                <div className="flex items-center gap-2">
                  <Badge variant={b.action === "BLOCK" ? "destructive" : "outline"}>{b.action}</Badge>
                  {b.blockType && <Badge variant="secondary">{b.blockType}</Badge>}
                </div>
                <p className="text-xs">Reason: {b.reason}</p>
                {b.note && <p className="text-xs text-muted-foreground">Note: {b.note}</p>}
                {b.expiresAt && <p className="text-xs text-muted-foreground">Expires: {formatDate(b.expiresAt)}</p>}
                <p className="text-xs text-muted-foreground">{formatDate(b.createdAt)}</p>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
