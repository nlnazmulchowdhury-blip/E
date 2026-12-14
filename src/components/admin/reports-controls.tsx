"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Download, FileText } from "lucide-react";

type ExportData = {
  totalOrders: number;
  totalSales: number;
  deliveredRevenue: number;
  refundTotal: number;
  userCount: number;
  sellerCount: number;
  productCount: number;
  topProducts: { title: string; quantity: number; revenue: number }[];
  statusBreakdown: { status: string; count: number }[];
  categoryRevenue: { label: string; value: number }[];
};

const RANGES = [
  { value: "7", label: "শেষ ৭ দিন" },
  { value: "30", label: "শেষ ৩০ দিন" },
  { value: "90", label: "শেষ ৯০ দিন" },
  { value: "365", label: "শেষ ১ বছর" },
  { value: "custom", label: "কাস্টম রেঞ্জ" },
];

export function ReportsControls({ data }: { data: ExportData }) {
  const router = useRouter();
  const sp = useSearchParams();
  const current = sp.get("range") ?? "30";
  const [from, setFrom] = useState(sp.get("from") ?? "");
  const [to, setTo] = useState(sp.get("to") ?? "");

  function applyRange(value: string) {
    if (value === "custom") {
      const params = new URLSearchParams(sp.toString());
      params.set("range", "custom");
      router.push(`/admin/reports?${params.toString()}`);
      return;
    }
    router.push(`/admin/reports?range=${value}`);
  }

  function applyCustom() {
    if (!from || !to) return;
    router.push(`/admin/reports?range=custom&from=${from}&to=${to}`);
  }

  function exportCSV() {
    const rows: string[] = [];
    rows.push("Metric,Value");
    rows.push(`Total Orders,${data.totalOrders}`);
    rows.push(`Total Sales,${data.totalSales}`);
    rows.push(`Delivered Revenue,${data.deliveredRevenue}`);
    rows.push(`Refund Total,${data.refundTotal}`);
    rows.push(`Total Customers,${data.userCount}`);
    rows.push(`Total Sellers,${data.sellerCount}`);
    rows.push(`Total Products,${data.productCount}`);
    rows.push("");
    rows.push("Top Products,Quantity,Revenue");
    for (const p of data.topProducts) {
      rows.push(`"${p.title}",${p.quantity},${p.revenue}`);
    }
    rows.push("");
    rows.push("Order Status,Count");
    for (const s of data.statusBreakdown) {
      rows.push(`${s.status},${s.count}`);
    }
    rows.push("");
    rows.push("Category,Revenue");
    for (const c of data.categoryRevenue) {
      rows.push(`"${c.label}",${c.value}`);
    }
    const blob = new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `temobay-reports-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <select
        value={current}
        onChange={(e) => applyRange(e.target.value)}
        className="h-9 rounded-md border border-input bg-background px-3 text-sm"
      >
        {RANGES.map((r) => (
          <option key={r.value} value={r.value}>
            {r.label}
          </option>
        ))}
      </select>
      {current === "custom" && (
        <>
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          />
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          />
          <Button size="sm" variant="secondary" onClick={applyCustom}>
            প্রয়োগ
          </Button>
        </>
      )}
      <Button size="sm" variant="outline" onClick={() => window.print()}>
        <FileText className="mr-1 size-4" /> PDF
      </Button>
      <Button size="sm" variant="outline" onClick={exportCSV}>
        <Download className="mr-1 size-4" /> Excel
      </Button>
    </div>
  );
}
