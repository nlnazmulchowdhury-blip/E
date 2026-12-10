import { Truck } from "lucide-react";
import { requireAdminOrStaff } from "@/lib/permissions";
import { getDeliveryCouriers } from "@/lib/delivery-couriers";
import {
  DeliveryCourierCreate,
  DeliveryCourierRow,
} from "@/components/admin/delivery-courier-form";

export const dynamic = "force-dynamic";

export const metadata = { title: "ডেলিভারি API" };

export default async function AdminShippingPage() {
  await requireAdminOrStaff();
  const couriers = await getDeliveryCouriers();

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">ডেলিভারি API</h1>

      </div>

      <DeliveryCourierCreate />

      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <Truck className="size-5 text-primary" />
          <h2 className="font-semibold">কুরিয়ার তালিকা</h2>
        </div>

        {couriers.length === 0 ? (
          <p className="rounded-xl border bg-card p-6 text-center text-sm text-muted-foreground">
            এখনো কোনো কুরিয়ার যোগ করা হয়নি — উপরের ফর্ম থেকে API যোগ করুন।
          </p>
        ) : (
          couriers.map((courier) => (
            <DeliveryCourierRow
              key={courier.id}
              courier={{
                id: courier.id,
                name: courier.name,
                apiBaseUrl: courier.apiBaseUrl,
                storeId: courier.storeId,
                active: courier.active,
                hasApiKey: Boolean(courier.apiKey),
              }}
            />
          ))
        )}
      </section>
    </div>
  );
}
