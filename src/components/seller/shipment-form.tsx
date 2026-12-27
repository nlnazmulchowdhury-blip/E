"use client";

import { useActionState, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { PackagePlus, Truck } from "lucide-react";
import {
  saveSellerShipment,
  fetchRedXCharge,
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
  defaultOrderId,
}: {
  orders: {
    id: string;
    orderNumber: string;
    customerName: string;
    itemCount: number;
    totalWeight: number;
  }[];
  couriers: CourierOption[];
  defaultOrderId?: string;
}) {
  const t = useTranslations("SellerShipmentForm");
  const [state, formAction, pending] = useActionState<ShippingState, FormData>(
    saveSellerShipment,
    {}
  );
  const initialOrderId =
    defaultOrderId && orders.some((order) => order.id === defaultOrderId)
      ? defaultOrderId
      : orders[0]?.id ?? "";
  const [selectedOrderId, setSelectedOrderId] = useState(initialOrderId);
  const [cost, setCost] = useState("0");
  const firstWeight = orders[0]?.totalWeight;
  const [weight, setWeight] = useState(firstWeight && firstWeight > 0 ? String(firstWeight) : "1");

  // অর্ডার বদলালে ওজন অটো-আপডেট (প্রোডাক্ট ওজন × পরিমাণ)
  useEffect(() => {
    const o = orders.find((x) => x.id === selectedOrderId);
    if (o && o.totalWeight > 0) setWeight(String(o.totalWeight));
  }, [selectedOrderId, orders]);
  const [chargeLoading, setChargeLoading] = useState(false);
  const [chargeMsg, setChargeMsg] = useState("");

  return (
    <form action={formAction} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="sm:col-span-2">
          <Label htmlFor="shipment-order">{t("selectOrder")}</Label>
          <select
            id="shipment-order"
            name="orderId"
            required
            value={selectedOrderId}
            onChange={(e) => setSelectedOrderId(e.target.value)}
            className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
          >
            <option value="">{t("selectOrderPlaceholder")}</option>
            {orders.map((order) => (
              <option key={order.id} value={order.id}>
                {t("orderOption", { number: order.orderNumber, name: order.customerName, count: order.itemCount })}
              </option>
            ))}
          </select>
          {state.errors?.orderId && (
            <p className="mt-1 text-xs text-destructive">{state.errors.orderId[0]}</p>
          )}
          {orders.length === 0 && (
            <p className="mt-1 text-xs text-muted-foreground">
              {t("noOrders")}
            </p>
          )}
        </div>

        <div>
          <Label htmlFor="shipment-partner">{t("deliveryPlatform")}</Label>
          <select
            id="shipment-partner"
            name="partner"
            required
            defaultValue={
              couriers.find((courier) => courier.id === "REDX" && courier.hasApiKey)?.id ??
              couriers[0]?.id ??
              ""
            }
            className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
          >
            {couriers.length === 0 && <option value="">{t("noCourier")}</option>}
            {couriers.map((courier) => (
              <option key={courier.id} value={courier.id}>
                {courier.name}
                {courier.hasApiKey ? " (API)" : ""}
              </option>
            ))}
          </select>
          {state.errors?.partner && (
            <p className="mt-1 text-xs text-destructive">{state.errors.partner[0]}</p>
          )}
        </div>

        <div>
          <Label htmlFor="shipment-cost">{t("shippingCost")}</Label>
          <Input
            id="shipment-cost"
            name="cost"
            type="number"
            min="0"
            step="0.01"
            value={cost}
            onChange={(e) => setCost(e.target.value)}
          />
          <div className="mt-1 flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={chargeLoading || !selectedOrderId}
              onClick={async () => {
                setChargeLoading(true);
                setChargeMsg("");
                const res = await fetchRedXCharge(selectedOrderId, Number(weight));
                if (res.charge != null) {
                  setCost(String(res.charge));
                  setChargeMsg(t("chargeMessage", { amount: res.charge }));
                } else {
                  setChargeMsg(res.error ?? t("chargeError"));
                }
                setChargeLoading(false);
              }}
            >
              {chargeLoading ? t("calculating") : t("calcCharge")}
            </Button>
            {chargeMsg && <span className="text-[11px] text-muted-foreground">{chargeMsg}</span>}
          </div>
          {state.errors?.cost && (
            <p className="mt-1 text-xs text-destructive">{state.errors.cost[0]}</p>
          )}
        </div>

        <div>
          <Label htmlFor="shipment-weight">{t("weight")}</Label>
          <Input
            id="shipment-weight"
            name="weight"
            type="number"
            min="0"
            step="0.001"
            value={weight}
            onChange={(e) => setWeight(e.target.value)}
            className={!weight || Number(weight) <= 0 ? "border-destructive focus:border-destructive focus:ring-destructive/20" : ""}
          />
          <p className="mt-1 text-[11px] text-muted-foreground">{t("weightNote")}</p>
          {state.errors?.weight && (
            <p className="mt-1 text-xs text-destructive">{state.errors.weight[0]}</p>
          )}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="shipment-tracking">{t("trackingOptional")}</Label>
          <Input
            id="shipment-tracking"
            name="trackingCode"
            placeholder={t("trackingPlaceholder")}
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
            {pending ? t("sending") : t("sendPickup")}
          </Button>
        </div>
      </div>

      {state.message && !state.errors && (
        <p className="rounded-lg bg-success-soft px-3 py-2 text-sm text-success-hover">
          {state.message}
        </p>
      )}
    </form>
  );
}
