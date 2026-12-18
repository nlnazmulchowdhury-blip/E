import { requireAdminOrStaff } from "@/lib/permissions";
import { getCustomerSettings, saveCustomerSettings } from "@/lib/actions/admin-customers";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export const dynamic = "force-dynamic";
export const metadata = { title: "কাস্টমার সেটিংস" };

export default async function CustomerSettingsPage() {
  await requireAdminOrStaff("customers");
  const settings = await getCustomerSettings();

  return (
    <div>
      <Button asChild variant="ghost" size="sm" className="mb-4">
        <Link href="/admin/customers">
          <ArrowLeft className="size-4" />
          কাস্টমার লিস্টে ফিরুন
        </Link>
      </Button>
      <h1 className="mb-6 text-2xl font-bold">কাস্টমার ম্যানেজমেন্ট সেটিংস</h1>

      <form action={saveCustomerSettings} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Customer Classification Criteria</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            <div>
              <Label>New Customer Time Period (days)</Label>
              <Input type="number" name="newDays" defaultValue={settings.newDays} />
            </div>
            <div>
              <Label>Regular Customer Min Successful Orders</Label>
              <Input type="number" name="regularMinOrders" defaultValue={settings.regularMinOrders} />
            </div>
            <div>
              <Label>VIP Customer Min Orders</Label>
              <Input type="number" name="vipMinOrders" defaultValue={settings.vipMinOrders} />
            </div>
            <div>
              <Label>VIP Customer Min Purchase Amount (৳)</Label>
              <Input type="number" name="vipMinSpend" defaultValue={settings.vipMinSpend} />
            </div>
          </CardContent>
        </Card>

        <Button type="submit">সেভ করুন</Button>
      </form>
    </div>
  );
}
