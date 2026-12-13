"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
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
  orderDate: string;
  courierName: string;
  shipmentStatus: string;
  trackingCode: string;
  barcodeUrl: string;
  qrUrl: string;
  trackingUrl: string;
  totalItems: number;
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
    style.textContent = `@media print { body * { visibility: hidden; } #shipping-label, #shipping-label * { visibility: visible; } #shipping-label { position: absolute; inset: 0 auto auto 0; width: 100%; border: 0; box-shadow: none; margin: 0; } .no-print { display: none !important; } @page { size: ${w}in ${h}in; margin: 8mm; } }`;
  }, [w, h]);

  return (
    <>
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/seller/shipping"
          className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
          Shipping-e firun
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
          style={{ width: `${w}in`, maxWidth: "100%" }}
          className="mx-auto rounded-xl border-2 border-black bg-white p-5 text-black"
        >
          <div className="flex items-start justify-between gap-3 border-b-2 border-dashed border-black/40 pb-3">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-widest text-black/60">
                Shipping Label
              </p>
              <h1 className="mt-1 text-lg font-bold leading-tight">{props.shopName}</h1>
              <p className="text-[11px] text-black/60">{props.sellerReturnAddress}</p>
            </div>
            <span className="rounded border-2 border-black px-2 py-1 text-xs font-bold uppercase">
              {props.isCod ? "COD" : "Prepaid"}
            </span>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
            <div>
              <p className="text-black/50">Order ID</p>
              <p className="font-mono text-sm font-bold">{props.orderNumber}</p>
            </div>
            <div className="text-right">
              <p className="text-black/50">Order Date</p>
              <p className="font-semibold">{props.orderDate}</p>
            </div>
            <div>
              <p className="text-black/50">Courier</p>
              <p className="flex items-center gap-1 font-semibold">
                <Truck className="size-3.5" />
                {props.courierName}
              </p>
            </div>
            <div className="text-right">
              <p className="text-black/50">Delivery Status</p>
              <p className="font-semibold">{props.shipmentStatus}</p>
            </div>
          </div>

          <div className="mt-4 border-y-2 border-black py-3 text-center">
            <p className="text-[10px] font-semibold uppercase tracking-widest text-black/50">
              Tracking Number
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
                Tracking number not generated yet
              </p>
            )}
          </div>

          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-black/50">
                Ship To (Recipient)
              </p>
              <p className="mt-1 font-semibold">{props.recipientName}</p>
              <p className="mt-0.5 flex items-start gap-1 text-xs">
                <Phone className="mt-0.5 size-3 shrink-0" />
                {props.recipientPhone}
              </p>
              <p className="mt-0.5 text-xs text-black/60">Alt Phone: —</p>
              <p className="mt-1 flex items-start gap-1 text-xs">
                <MapPin className="mt-0.5 size-3 shrink-0" />
                <span>{props.recipientAddress}</span>
              </p>
              <p className="mt-1 text-[11px] text-black/60">
                District: — | Thana: — | Postal: —
              </p>
              <p className="mt-1 text-[11px] text-black/60">
                Delivery Instructions: {props.deliveryInstructions}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-black/50">
                Ship From (Seller)
              </p>
              <p className="mt-1 font-semibold">{props.shopName}</p>
              <p className="mt-0.5 flex items-start gap-1 text-xs">
                <Phone className="mt-0.5 size-3 shrink-0" />
                {props.sellerPhone}
              </p>
              <p className="mt-1 text-xs">{props.sellerReturnAddress}</p>
              <p className="mt-1 text-[11px] text-black/60">
                Return Address: {props.sellerReturnAddress}
              </p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2 border-t-2 border-dashed border-black/40 pt-3 text-xs sm:grid-cols-4">
            <div>
              <p className="text-black/50">Total Items</p>
              <p className="flex items-center gap-1 font-bold">
                <Package className="size-3.5" />
                {props.totalItems}
              </p>
            </div>
            <div>
              <p className="text-black/50">Parcel Weight</p>
              <p className="flex items-center gap-1 font-bold">
                <Scale className="size-3.5" />
                —
              </p>
            </div>
            <div>
              <p className="text-black/50">Shipping Cost</p>
              <p className="font-bold">{props.shippingCost}</p>
            </div>
            <div>
              {props.isCod ? (
                <>
                  <p className="text-black/50">COD Collect Amount</p>
                  <p className="font-bold">{props.total}</p>
                </>
              ) : (
                <>
                  <p className="text-black/50">Payment</p>
                  <p className="font-bold">Prepaid</p>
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
              <p className="font-semibold text-black">Scan to track your order</p>
              <p className="mt-0.5 break-all">{props.trackingUrl}</p>
            </div>
          </div>

          <div className="mt-3 border-t border-black/30 pt-2 text-center text-[10px] text-black/60">
            <p>{props.siteName} • www.temobay.com</p>
            <p>Customer Support: {props.supportPhone} • {props.supportEmail}</p>
            <p className="mt-1">Thank you for shopping with {props.shopName}</p>
          </div>
        </div>
      </div>
    </>
  );
}
