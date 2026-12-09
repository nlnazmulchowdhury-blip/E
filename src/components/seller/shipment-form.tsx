"use client";

import { useActionState } from "react";
import { PackagePlus, Truck } from "lucide-react";
import {
  saveSellerShipment,
  type ShippingState,
} from "@/lib/actions/seller-shipping";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export type CourierOption = {
  id: string;
  name: string;
  hasApiKey: boolean;
};

export function ShipmentForm({
  orders,
  couriers,
}: {
  orders: {
    id: string;
    orderNumber: string;
    customerName: string;
    itemCount: number;
  }[];
  couriers: CourierOption[];
}) {
  const [state, formAction, pending] = useActionState<ShippingState, FormData>(
    saveSellerShipment,
    {}
  );

  return (
    <form action={formAction} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="sm:col-span-2">
          <Label htmlFor="shipment-order">অর্ডার নির্বাচন করুন</Label>
          <select
            id="shipment-order"
            name="orderId"
            required
            defaultValue=""
            className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
          >
            <option value="">— অর্ডার নির্বাচন করুন —</option>
            {orders.map((order) => (
              <option key={order.id} value={order.id}>
                {order.orderNumber} — {order.customerName} ({order.itemCount} আইটেম)
              </option>
            ))}
          </select>
          {state.errors?.orderId && (
            <p className="mt-1 text-xs text-destructive">{state.errors.orderId[0]}</p>
          )}
          {orders.length === 0 && (
            <p className="mt-1 text-xs text-muted-foreground">
              ডেলিভারিতে পাঠানোর মতো নতুন অর্ডার নেই।
            </p>
          )}
        </div>

        <div>
          <Label htmlFor="shipment-partner">ডেলিভারি প্লাটফর্ম</Label>
          <select
            id="shipment-partner"
            name="partner"
            required
            defaultValue={couriers[0]?.id ?? ""}
            className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
          >
            {couriers.length === 0 && <option value="">— কোনো কুরিয়ার নেই —</option>}
            {couriers.map((courier) => (
              <option key={courier.id} value={courier.id}>
                {courier.name}
                {courier.hasApiKey ? " (API)" : ""}
              </option>
            ))}
          </select>
          <p className="mt-1 text-[11px] text-muted-foreground">
            অ্যাডমিন যেসব কুরিয়ার চালু করেছে সেগুলোই এখানে দেখা যায়
          </p>
          {state.errors?.partner && (
            <p className="mt-1 text-xs text-destructive">{state.errors.partner[0]}</p>
          )}
        </div>

        <div>
          <Label htmlFor="shipment-cost">শিপিং খরচ (৳)</Label>
          <Input
            id="shipment-cost"
            name="cost"
            type="number"
            min="0"
            step="0.01"
            defaultValue="0"
          />
          {state.errors?.cost && (
            <p className="mt-1 text-xs text-destructive">{state.errors.cost[0]}</p>
          )}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="shipment-tracking">ট্র্যাকিং নম্বর (ঐচ্ছিক)</Label>
          <Input
            id="shipment-tracking"
            name="trackingCode"
            placeholder="খালি রাখলে নিজেই তৈরি হবে"
            maxLength={60}
          />
          {state.errors?.trackingCode && (
            <p className="mt-1 text-xs text-destructive">
              {state.errors.trackingCode[0]}
            </p>
          )}
        </div>
        <div className="flex items-end">
          <Button
            type="submit"
            disabled={pending || orders.length === 0 || couriers.length === 0}
          >
            {pending ? (
              <Truck className="size-4 animate-pulse" />
            ) : (
              <PackagePlus className="size-4" />
            )}
            {pending ? "পাঠানো হচ্ছে..." : "কুরিয়ারে পাঠান"}
          </Button>
        </div>
      </div>

      {state.message && !state.errors && (
        <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
          {state.message}
        </p>
      )}
    </form>
  );
}
