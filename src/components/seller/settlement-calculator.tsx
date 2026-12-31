"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Calculator } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatBDT } from "@/lib/format";

export function SettlementCalculator() {
  const t = useTranslations("SellerEarnings");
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

  const fmt = (n: number) => formatBDT(n).replace("৳", "৳\u2009");

  return (
    <div className="space-y-3">
      <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
        <Calculator className="size-4 text-primary-hover" />
        {t("calcTitle")}
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor="calcPrice" className="text-xs font-medium text-muted-foreground">
            {t("calcPrice")}
          </Label>
          <Input
            id="calcPrice"
            inputMode="decimal"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            className="mt-1"
          />
        </div>
        <div>
          <Label htmlFor="calcDelivery" className="text-xs font-medium text-muted-foreground">
            {t("calcDelivery")}
          </Label>
          <Input
            id="calcDelivery"
            inputMode="decimal"
            value={delivery}
            onChange={(e) => setDelivery(e.target.value)}
            className="mt-1"
          />
        </div>
        <div>
          <Label htmlFor="calcCommission" className="text-xs font-medium text-muted-foreground">
            {t("calcCommission")}
          </Label>
          <Input
            id="calcCommission"
            inputMode="decimal"
            value={commissionRate}
            onChange={(e) => setCommissionRate(e.target.value)}
            className="mt-1"
          />
        </div>
        <div>
          <Label htmlFor="calcAds" className="text-xs font-medium text-muted-foreground">
            {t("calcAds")}
          </Label>
          <Input
            id="calcAds"
            inputMode="decimal"
            value={ads}
            onChange={(e) => setAds(e.target.value)}
            className="mt-1"
          />
        </div>
      </div>
      <div className="space-y-1 rounded-lg bg-muted/50 p-3 text-sm text-foreground">
        <div className="flex justify-between">
          <span>{t("calcCustomerPays")}</span>
          <span className="tabular-nums">{fmt(calc.customerPays)}</span>
        </div>
        <div className="flex justify-between text-danger">
          <span>{t("calcMinusDelivery")}</span>
          <span className="tabular-nums">-{fmt(calc.d)}</span>
        </div>
        <div className="flex justify-between text-danger">
          <span>{t("calcMinusCommission")}</span>
          <span className="tabular-nums">-{fmt(calc.commission)}</span>
        </div>
        <div className="flex justify-between text-danger">
          <span>{t("calcMinusAds")}</span>
          <span className="tabular-nums">-{fmt(calc.a)}</span>
        </div>
        <div className="flex justify-between border-t pt-1 font-bold">
          <span>{t("calcYouGet")}</span>
          <span className="tabular-nums text-success-hover">{fmt(calc.sellerGets)}</span>
        </div>
      </div>
    </div>
  );
}
