"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { ArrowLeft, MapPin, Package, Phone, Truck, Scale } from "lucide-react";
import { PrintLabelButton } from "@/components/seller/print-label-button";

type Props = {
  shopName: string;
  sellerPhone: string;
  sellerReturnAddress: string;
  recipientName: string;
  recipientPhone: string;
  recipientAddress: string;
  deliveryInstructions: string;
  orderNumber: string;
  orderReference?: string;
  orderDate: string;
  courierName: string;
  shipmentStatus: string;
  trackingCode: string;
  barcodeUrl: string;
  qrUrl: string;
  trackingUrl: string;
  totalItems: number;
  parcelWeight?: string;
  products?: string;
  shippingCost: string;
  total: string;
  isCod: boolean;
  siteName: string;
  supportPhone: string;
  supportEmail: string;
};

const PRESETS = [
  { id: "4x6", label: "4x6 inch (Thermal)", w: 4, h: 6 },
  { id: "a6", label: "A6 (4.13x5.83 in)", w: 4.13, h: 5.83 },
  { id: "a5", label: "A5 (5.83x8.27 in)", w: 5.83, h: 8.27 },
  { id: "custom", label: "Custom", w: 4, h: 6 },
];

export function ShippingLabelView(props: Props) {
  const t = useTranslations("SellerShippingLabel");
  const tSeller = useTranslations("Seller");
  const [sizeId, setSizeId] = useState("4x6");
  const [customW, setCustomW] = useState(4);
  const [customH, setCustomH] = useState(6);

  const preset = PRESETS.find((p) => p.id === sizeId) ?? PRESETS[0];
  const w = sizeId === "custom" ? customW : preset.w;
  const h = sizeId === "custom" ? customH : preset.h;

  useEffect(() => {
    const id = "label-print-style";
    let style = document.getElementById(id) as HTMLStyleElement | null;
    if (!style) {
      style = document.createElement("style");
      style.id = id;
      document.head.appendChild(style);
    }
    style.textContent = `@media print { header, footer, nav, .no-print { display: none !important; } html, body { height: 0 !important; min-height: 0 !important; overflow: hidden !important; margin: 0 !important; padding: 0 !important; } #shipping-label { position: absolute; top: 0; left: 0; width: 100%; border: 0; box-shadow: none; margin: 0; padding: 2mm !important; font-size: 9px; line-height: 1.0; } #shipping-label h1 { font-size: 12px; margin: 0; } #shipping-label p { margin: 0; } #shipping-label img { max-height: 24px; } #shipping-label .size-[72px] { width: 48px !important; height: 48px !important; } #shipping-label .mt-4, #shipping-label .mt-3, #shipping-label .mt-1, #shipping-label .mt-0.5 { margin-top: 0.5mm !important; } #shipping-label .gap-3, #shipping-label .gap-2 { gap: 0.5mm !important; } #shipping-label .py-3 { padding-top: 0.3mm !important; padding-bottom: 0.3mm !important; } #shipping-label .pb-3 { padding-bottom: 0.3mm !important; } #shipping-label .pt-3, #shipping-label .pt-2 { padding-top: 0.3mm !important; } #shipping-label .border-y-2, #shipping-label .border-t-2, #shipping-label .border-b-2 { border-width: 1px !important; } #shipping-label .text-[10px] { font-size: 9px !important; } #shipping-label .text-[11px] { font-size: 8px !important; } #shipping-label .text-xs { font-size: 8px !important; } #shipping-label .text-sm { font-size: 9px !important; } @page { size: ${w}in ${h}in; margin: 1mm; } }`;
  }, [w, h]);

  return (
    <>
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/seller/shipping"
          className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
          {tSeller("backToShipping")}
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <label className="text-xs text-muted-foreground">
            Label size:
            <select
              value={sizeId}
              onChange={(e) => setSizeId(e.target.value)}
              className="ml-2 rounded border bg-background px-2 py-1 text-sm"
            >
              {PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </label>
          {sizeId === "custom" && (
            <>
              <input
                type="number"
                min={1}
                step="0.1"
                value={customW}
                onChange={(e) => setCustomW(Number(e.target.value) || 1)}
                className="w-16 rounded border bg-background px-2 py-1 text-sm"
                placeholder="W"
              />
              <span className="text-xs">x</span>
              <input
                type="number"
                min={1}
                step="0.1"
                value={customH}
                onChange={(e) => setCustomH(Number(e.target.value) || 1)}
                className="w-16 rounded border bg-background px-2 py-1 text-sm"
                placeholder="H"
              />
              <span className="text-xs text-muted-foreground">inches</span>
            </>
          )}
          <PrintLabelButton />
        </div>
      </div>

      <div className="mt-4 overflow-x-auto">
        <div
          id="shipping-label"
          style={{ width: "100%", maxWidth: `${w}in` }}
          className="mx-auto rounded-xl border-2 border-black bg-white p-5 text-black"
        >
          <div className="flex items-start justify-between gap-3 border-b-2 border-dashed border-black/40 pb-3">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-widest text-black/60">
                {t("shippingLabel")}
              </p>
              <h1 className="mt-1 text-lg font-bold leading-tight">{props.shopName}</h1>
              <p className="text-[11px] text-black/60">{props.sellerReturnAddress}</p>
            </div>
            <span className="rounded border-2 border-black px-2 py-1 text-xs font-bold uppercase">
              {props.isCod ? t("cod") : t("prepaid")}
            </span>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
            <div>
              <p className="text-black/50">{t("orderId")}</p>
              <p className="font-mono text-sm font-bold">{props.orderNumber}</p>
              {props.orderReference && props.orderReference !== "—" ? (
                <p className="text-[10px] text-black/60">Ref: {props.orderReference}</p>
              ) : null}
            </div>
            <div className="text-right">
              <p className="text-black/50">{t("orderDate")}</p>
              <p className="font-semibold">{props.orderDate}</p>
            </div>
            <div>
              <p className="text-black/50">{t("courier")}</p>
              <p className="flex items-center gap-1 font-semibold">
                <Truck className="size-3.5" />
                {props.courierName}
              </p>
            </div>
            <div className="text-right">
              <p className="text-black/50">{t("deliveryStatus")}</p>
              <p className="font-semibold">{props.shipmentStatus}</p>
            </div>
          </div>

          <div className="mt-4 border-y-2 border-black py-3 text-center">
            <p className="text-[10px] font-semibold uppercase tracking-widest text-black/50">
              {t("trackingNumber")}
            </p>
            <p className="mt-1 font-mono text-base font-bold tracking-wider">
              {props.trackingCode || "—"}
            </p>
            {props.barcodeUrl ? (
              <div className="mt-2 flex justify-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={props.barcodeUrl}
                  alt={props.trackingCode}
                  className="h-12 w-auto max-w-full"
                />
              </div>
            ) : (
              <p className="mt-2 text-[10px] text-black/50">
                {t("trackingNotGenerated")}
              </p>
            )}
          </div>

          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-black/50">
                {t("shipTo")}
              </p>
              <p className="mt-1 font-semibold">{props.recipientName}</p>
              <p className="mt-0.5 flex items-start gap-1 text-xs">
                <Phone className="mt-0.5 size-3 shrink-0" />
                {props.recipientPhone}
              </p>
              <p className="mt-1 flex items-start gap-1 text-xs">
                <MapPin className="mt-0.5 size-3 shrink-0" />
                <span>{props.recipientAddress}</span>
              </p>
              <p className="mt-1 text-[11px] text-black/60">
                {t("deliveryInstructions")}: {props.deliveryInstructions}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-black/50">
                {t("shipFrom")}
              </p>
              <p className="mt-1 font-semibold">{props.shopName}</p>
              <p className="mt-0.5 flex items-start gap-1 text-xs">
                <Phone className="mt-0.5 size-3 shrink-0" />
                {props.sellerPhone}
              </p>
              <p className="mt-1 text-xs">{props.sellerReturnAddress}</p>

            </div>
          </div>

          {props.products ? (
            <p className="mt-2 line-clamp-2 text-[10px] text-black/70">
              Products: {props.products}
            </p>
          ) : null}
          <div className="mt-4 grid grid-cols-2 gap-2 border-t-2 border-dashed border-black/40 pt-3 text-xs sm:grid-cols-4">
            <div>
              <p className="text-black/50">{t("totalItems")}</p>
              <p className="flex items-center gap-1 font-bold">
                <Package className="size-3.5" />
                {props.totalItems}
              </p>
            </div>
            <div>
              <p className="text-black/50">{t("parcelWeight")}</p>
              <p className="flex items-center gap-1 font-bold">
                <Scale className="size-3.5" />
                {props.parcelWeight || "—"}
              </p>
            </div>
            <div>
              <p className="text-black/50">{t("shippingCost")}</p>
              <p className="font-bold">{props.shippingCost}</p>
            </div>
            <div>
              {props.isCod ? (
                <>
                  <p className="text-black/50">{t("codCollectAmount")}</p>
                  <p className="font-bold">{props.total}</p>
                </>
              ) : (
                <>
                  <p className="text-black/50">{t("payment")}</p>
                  <p className="font-bold">{t("prepaid")}</p>
                </>
              )}
            </div>
          </div>

          <div className="mt-4 flex items-center gap-3 border-t-2 border-dashed border-black/40 pt-3">
            <div className="shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={props.qrUrl} alt="Tracking QR" className="size-[72px]" />
            </div>
            <div className="text-[10px] text-black/60">
              <p className="font-semibold text-black">{t("scanToTrack")}</p>
              <p className="mt-0.5 break-all">{props.trackingUrl}</p>
            </div>
          </div>

          <div className="mt-3 border-t border-black/30 pt-2 text-center text-[10px] text-black/60">
            <p>{props.siteName} • www.temobay.com</p>
            <p>{t("customerSupport")}: {props.supportPhone} • {props.supportEmail}</p>
            <p className="mt-1">{t("thankYou")} {props.shopName}</p>
          </div>
        </div>
      </div>
    </>
  );
}
