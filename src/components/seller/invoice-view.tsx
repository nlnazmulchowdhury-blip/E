"use client";

import Link from "next/link";
import { ArrowLeft, MapPin, Package, ReceiptText, Store, User } from "lucide-react";
import { formatBDT } from "@/lib/format";
import { InvoiceDownloadButton } from "@/components/seller/invoice-download-button";

export type InvoiceViewData = {
  shopName: string;
  tinNumber: string | null;
  shopAddress: string | null;
  orderNumber: string;
  parentOrderNumber: string | null;
  date: string;
  customerName: string;
  customerAddress: string | null;
  items: { title: string; quantity: number; price: number }[];
  subtotal: number;
  shipping: number;
  total: number;
};

export function InvoiceView({ data }: { data: InvoiceViewData }) {
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <Link
            href="/seller/orders"
            className="mb-1 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" />
            অর্ডারে ফিরুন
          </Link>
          <h1 className="text-2xl font-bold">Invoice</h1>
          <p className="break-all text-sm text-muted-foreground">{data.orderNumber}</p>
        </div>
        <InvoiceDownloadButton data={data} />
      </div>

      <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
        {/* Header */}
        <div className="flex flex-col gap-3 border-b bg-muted/40 p-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Store className="size-4 text-muted-foreground" />
              <p className="break-words font-semibold">{data.shopName}</p>
            </div>
            <p className="mt-1 break-words text-sm text-muted-foreground">
              TIN/GST: {data.tinNumber ?? "—"}
            </p>
            {data.shopAddress ? (
              <p className="break-words text-sm text-muted-foreground">{data.shopAddress}</p>
            ) : null}
          </div>
          <div className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
            <ReceiptText className="size-3.5" />
            INVOICE
          </div>
        </div>

        {/* Order + Customer */}
        <div className="grid gap-4 p-5 sm:grid-cols-2">
          <div className="min-w-0 space-y-1 text-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              অর্ডার তথ্য
            </p>
            <p className="break-all">
              <span className="text-muted-foreground">নম্বর: </span>
              <span className="font-medium">{data.orderNumber}</span>
            </p>
            {data.parentOrderNumber ? (
              <p className="break-all">
                <span className="text-muted-foreground">মূল অর্ডার: </span>
                <span className="font-medium">{data.parentOrderNumber}</span>
              </p>
            ) : null}
            <p>
              <span className="text-muted-foreground">তারিখ: </span>
              <span className="font-medium">{data.date}</span>
            </p>
          </div>
          <div className="min-w-0 space-y-1 text-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              ক্রেতা
            </p>
            <p className="flex items-start gap-1.5">
              <User className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
              <span className="break-words font-medium">{data.customerName}</span>
            </p>
            <p className="flex items-start gap-1.5">
              <MapPin className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
              <span className="break-words text-muted-foreground">
                {data.customerAddress ?? "—"}
              </span>
            </p>
          </div>
        </div>

        {/* Items */}
        <div className="border-t">
          <div className="hidden grid-cols-[minmax(0,1fr)_4rem_7rem_7rem] gap-3 bg-muted/40 px-5 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground sm:grid">
            <span>পণ্য</span>
            <span className="text-center">পরিমাণ</span>
            <span className="text-right">দাম</span>
            <span className="text-right">মোট</span>
          </div>
          <ul className="divide-y">
            {data.items.map((it, i) => (
              <li
                key={i}
                className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 px-5 py-3 text-sm sm:grid-cols-[minmax(0,1fr)_4rem_7rem_7rem] sm:items-center"
              >
                <span className="flex min-w-0 items-start gap-2 wrap-anywhere font-medium">
                  <Package className="mt-0.5 size-3.5 shrink-0 text-muted-foreground sm:hidden" />
                  {it.title}
                </span>
                <span className="whitespace-nowrap text-right text-muted-foreground sm:text-center">
                  <span className="sm:hidden">× </span>
                  {it.quantity}
                </span>
                <span className="hidden whitespace-nowrap text-right text-muted-foreground sm:block">
                  {formatBDT(it.price)}
                </span>
                <span className="whitespace-nowrap text-right font-medium">
                  {formatBDT(it.price * it.quantity)}
                </span>
              </li>
            ))}
          </ul>
        </div>

        {/* Totals */}
        <div className="border-t bg-muted/20 p-5">
          <dl className="ml-auto w-full max-w-xs space-y-1.5 text-sm">
            <div className="flex items-center justify-between gap-4">
              <dt className="text-muted-foreground">সাবটোটাল</dt>
              <dd className="whitespace-nowrap font-medium">{formatBDT(data.subtotal)}</dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-muted-foreground">ডেলিভারি চার্জ</dt>
              <dd className="whitespace-nowrap font-medium">{formatBDT(data.shipping)}</dd>
            </div>
            <div className="mt-2 flex items-center justify-between gap-4 border-t pt-2 text-base">
              <dt className="font-semibold">সর্বমোট</dt>
              <dd className="whitespace-nowrap font-bold text-primary">{formatBDT(data.total)}</dd>
            </div>
          </dl>
        </div>
      </div>
    </div>
  );
}
