"use client";

import { useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function SettlementCalculator() {
  const [price, setPrice] = useState("1550");
  const [delivery, setDelivery] = useState("75");
  const [commissionRate, setCommissionRate] = useState("10");
  const [ads, setAds] = useState("0");

  const calc = useMemo(() => {
    const p = Number(price) || 0;
    const d = Number(delivery) || 0;
    const r = Number(commissionRate) || 0;
    const a = Number(ads) || 0;
    const customerPays = p + d;
    const commission = (p * r) / 100;
    const sellerGets = p - commission - a;
    return { customerPays, commission, sellerGets, d, a };
  }, [price, delivery, commissionRate, ads]);

  const fmt = (n: number) => `৳${n.toFixed(0)}`;

  return (
    <div className="rounded-xl border bg-card p-4 space-y-3">
      <p className="font-semibold text-sm">Settlement Calculator</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label>Product price</Label>
          <Input value={price} onChange={(e) => setPrice(e.target.value)} />
        </div>
        <div>
          <Label>Delivery charge</Label>
          <Input value={delivery} onChange={(e) => setDelivery(e.target.value)} />
        </div>
        <div>
          <Label>Commission %</Label>
          <Input value={commissionRate} onChange={(e) => setCommissionRate(e.target.value)} />
        </div>
        <div>
          <Label>Ads cost</Label>
          <Input value={ads} onChange={(e) => setAds(e.target.value)} />
        </div>
      </div>
      <div className="rounded-lg bg-muted/50 p-3 text-sm space-y-1">
        <div className="flex justify-between"><span>Customer pays</span><span>{fmt(calc.customerPays)}</span></div>
        <div className="flex justify-between text-danger"><span>- Delivery</span><span>-{fmt(calc.d)}</span></div>
        <div className="flex justify-between text-danger"><span>- Commission</span><span>-{fmt(calc.commission)}</span></div>
        <div className="flex justify-between text-danger"><span>- Ads</span><span>-{fmt(calc.a)}</span></div>
        <div className="flex justify-between font-bold border-t pt-1"><span>You get</span><span className="text-success">{fmt(calc.sellerGets)}</span></div>
      </div>
    </div>
  );
}
