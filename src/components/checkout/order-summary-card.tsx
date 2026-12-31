"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Truck, Zap } from "lucide-react";
import { formatBDT } from "@/lib/format";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { fetchDeliveryCharge } from "@/lib/actions/checkout";

type SummaryItem = {
  id: string;
  image: string;
  title: string;
  quantity: number;
  lineTotal: number;
};

const PRICING = {
  STANDARD: { inside: 60, outside: 120 },
  EXPRESS: { inside: 120, outside: 200 },
} as const;

export function OrderSummaryCard({
  items,
  subtotal,
  isDhaka: initialIsDhaka,
  totalWeight = 0,
  initialDistrict = "",
  allFreeDelivery = false,
}: {
  items: SummaryItem[];
  subtotal: number;
  isDhaka: boolean;
  totalWeight?: number;
  initialDistrict?: string;
  allFreeDelivery?: boolean;
}) {
  const t = useTranslations("Checkout");
  const [isDhaka, setIsDhaka] = useState(initialIsDhaka);
  const [district, setDistrict] = useState(initialDistrict);
  const [method, setMethod] = useState<"STANDARD" | "EXPRESS">("STANDARD");
    const [redxCharge, setRedxCharge] = useState<number | null>(null);
  const [redxFlat, setRedxFlat] = useState(false);
  const [loading, setLoading] = useState(false);


  useEffect(() => {
    function handler(e: Event) {
      const detail = (e as CustomEvent<{ isDhaka: boolean; district?: string }>).detail;
      if (detail && typeof detail.isDhaka === "boolean") setIsDhaka(detail.isDhaka);
      if (detail?.district !== undefined) setDistrict(detail.district);
    }
    window.addEventListener("checkout:address-zone", handler);
    return () => window.removeEventListener("checkout:address-zone", handler);
  }, []);

  // ঠিকানা/ওজন বদলালে RedX API থেকে চার্জ হিসাব করি
  useEffect(() => {
    let cancelled = false;
    if (!district) {
      setRedxCharge(null);
      setRedxFlat(false);
      return;
    }
    setLoading(true);
    fetchDeliveryCharge(district, totalWeight, subtotal)
      .then(async (res) => {
        if (cancelled) return;
        setRedxCharge(res.charge);
        // RedX স্যান্ডবক্সে ফ্ল্যাট চার্জ ফেরত দেয় — ওজন ১ কেজির চার্জের সাথে তুলনা করে বুঝি
        // ১ কেজি বা তার কম হলে তুলনা অর্থহীন — RedX চার্জই পূর্ণ চার্জ ধরি (ডাবল চার্জ এড়াতে)
        if (res.charge != null && totalWeight > 1) {
          try {
            const base = await fetchDeliveryCharge(district, 1, subtotal);
            if (!cancelled) setRedxFlat(base.charge === res.charge);
          } catch {
            if (!cancelled) setRedxFlat(false);
          }
        } else {
          if (!cancelled) setRedxFlat(false);
        }
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setRedxCharge(null);
        setRedxFlat(false);
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [district, totalWeight, subtotal]);

  const fixedShipping =
    PRICING[method][isDhaka ? "inside" : "outside"];
  // ডেলিভারি চার্জ আগের মত (RedX বা ফিক্সড)
  const shipping = allFreeDelivery
    ? 0
    : redxCharge != null
      ? method === "EXPRESS"
        ? redxCharge + 80
        : redxCharge
      : fixedShipping;
  const weightAware = !allFreeDelivery && redxCharge != null && !redxFlat;
  // নিচে দেখানোর জন্য ওজন-ভিত্তিক হিসাব
  const weightCharge = allFreeDelivery
    ? 0
    : totalWeight > 0 ? totalWeight * (isDhaka ? 15 : 30) : 0;

  return (
    <Card className="sticky top-32">
      <CardHeader>
        <CardTitle>{t("summary")}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="max-h-52 space-y-3 overflow-y-auto pr-1">
          {items.map((item) => (
            <div key={item.id} className="flex items-center gap-3 text-sm">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={item.image}
                alt=""
                className="size-12 shrink-0 rounded-md border object-cover"
              />
              <span className="line-clamp-1 min-w-0 flex-1 break-words text-muted-foreground [overflow-wrap:anywhere]">
                {item.title} × {item.quantity}
              </span>
              <span className="font-medium">{formatBDT(item.lineTotal)}</span>
            </div>
          ))}
        </div>

        <div className="space-y-2 border-t pt-3">
          <p className="text-xs font-semibold uppercase text-muted-foreground">
            {t("deliveryMethod")}
          </p>
          <label className="flex cursor-pointer items-center gap-2 rounded-lg border p-2.5 text-sm hover:bg-muted/50">
            <input
              type="radio"
              name="deliveryMethod"
              value="STANDARD"
              form="checkout-form"
              checked={method === "STANDARD"}
              onChange={() => setMethod("STANDARD")}
            />
            <Truck className="size-4 text-primary" />
            <span className="flex-1">{t("standard")}</span>
            <span className="font-medium">
              {loading
                ? "..."
                : formatBDT(
                    redxCharge != null ? redxCharge : PRICING.STANDARD[isDhaka ? "inside" : "outside"]
                  )}
            </span>
          </label>
          <label className="flex cursor-pointer items-center gap-2 rounded-lg border p-2.5 text-sm hover:bg-muted/50">
            <input
              type="radio"
              name="deliveryMethod"
              value="EXPRESS"
              form="checkout-form"
              checked={method === "EXPRESS"}
              onChange={() => setMethod("EXPRESS")}
            />
            <Zap className="size-4 text-warning" />
            <span className="flex-1">{t("express")}</span>
            <span className="font-medium">
              {loading
                ? "..."
                : formatBDT(
                    redxCharge != null
                      ? redxCharge + 80
                      : PRICING.EXPRESS[isDhaka ? "inside" : "outside"]
                  )}
            </span>
          </label>
        </div>

        <div className="flex justify-between border-t pt-3 text-sm">
          <span className="text-muted-foreground">{t("subtotal")}</span>
          <span className="font-medium">{formatBDT(subtotal)}</span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">{t("deliveryCharge")}</span>
          <span className={allFreeDelivery ? "font-medium text-success-hover" : "font-medium"}>
            {allFreeDelivery
              ? t("freeDeliveryLabel")
              : loading
                ? t("calculating")
                : formatBDT(shipping)}
          </span>
        </div>
        {!weightAware && totalWeight > 0 && (
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>{t("weightCharge", { weight: totalWeight })}</span>
            <span>+{formatBDT(weightCharge)}</span>
          </div>
        )}

        <div className="flex justify-between border-t pt-3 text-base">
          <span className="font-semibold">{t("grandTotal")}</span>
          <span className="font-bold text-price">{formatBDT(subtotal + shipping + (weightAware ? 0 : weightCharge))}</span>
        </div>
        {weightAware && (
          <p className="text-[11px] text-muted-foreground">
            {t("redxNote")}
          </p>
        )}
        {!weightAware && totalWeight > 0 && (
          <p className="text-[11px] text-muted-foreground">
            {t("weightNote", { weight: totalWeight })}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
