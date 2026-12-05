"use client";

import { FileSpreadsheet, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { SellerAnalytics } from "@/lib/seller-analytics";

function csvCell(value: string | number | null | undefined) {
  const text = value == null ? "" : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

function buildCsv(analytics: SellerAnalytics) {
  const rows: (string | number | null | undefined)[][] = [
    ["TemoBay Seller Analytics"],
    ["Range", analytics.rangeLabel],
    ["Period", analytics.periodLabel],
    [],
    ["Revenue Statistics"],
    ["Metric", "Value"],
    ["Gross Sales (BDT)", analytics.grossSales],
    ["Net Sales (BDT)", analytics.netSales],
    ["Refunded (BDT)", analytics.deductions],
    ["Delivered Revenue (BDT)", analytics.deliveredRevenue],
    ["Pending Revenue (BDT)", analytics.pendingRevenue],
    ["Average Order Value (BDT)", analytics.averageOrderValue.toFixed(2)],
    ["Daily Average Sales (BDT)", analytics.dailyAverage.toFixed(2)],
    ["Total Orders", analytics.totalOrders],
    ["Delivered Orders", analytics.deliveredOrders],
    ["Products Sold", analytics.productsSold],
    ["Customers", analytics.customers],
    ["Orders Per Customer", analytics.ordersPerCustomer.toFixed(2)],
    [],
    ["Orders by Status"],
    ["Status", "Orders"],
    ["Pending", analytics.orderStatus.pending],
    ["Processing", analytics.orderStatus.processing],
    ["Delivered", analytics.orderStatus.delivered],
    ["Cancelled / Returned / Refunded", analytics.orderStatus.cancelled],
    [],
    ["Total Sales Chart"],
    ["Period", "Net Sales (BDT)", "Gross Sales (BDT)", "Orders", "Pending", "Processing", "Delivered"],
    ...analytics.series.map((point) => [
      point.label,
      point.sales,
      point.gross,
      point.orders,
      point.pending,
      point.processing,
      point.delivered,
    ]),
    [],
    ["Best Selling Products (Top 10)"],
    ["Product", "Price (BDT)", "Sold", "Revenue (BDT)", "Stock"],
    ...analytics.bestProducts.map((product) => [
      product.title,
      product.price,
      product.quantity,
      product.revenue,
      product.inStock ? "In Stock" : "Out of Stock",
    ]),
    [],
    ["Sales by Category"],
    ["Category", "Revenue (BDT)", "Quantity", "Share (%)"],
    ...analytics.categories.map((category) => [
      category.name,
      category.revenue,
      category.quantity,
      category.share.toFixed(2),
    ]),
    [],
    ["Conversion Rate"],
    ["Customers (Visitors with orders)", analytics.customers],
    ["Total Orders", analytics.totalOrders],
    ["Delivered Orders", analytics.deliveredOrders],
    ["Delivered Conversion Rate (%)", analytics.conversionRate.toFixed(2)],
  ];

  // বাংলা টেক্সট Excel-এ ঠিকভাবে দেখাতে UTF-8 BOM যোগ করা হয়েছে
  return `\uFEFF${rows.map((row) => row.map(csvCell).join(",")).join("\r\n")}`;
}

export function AnalyticsExport({ analytics }: { analytics: SellerAnalytics }) {
  const handleExcel = () => {
    const blob = new Blob([buildCsv(analytics)], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `temobay-seller-analytics-${analytics.range}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-wrap gap-2 analytics-no-print">
      <Button type="button" variant="outline" size="sm" onClick={() => window.print()}>
        <Printer className="size-4" />
        Export PDF
      </Button>
      <Button type="button" variant="outline" size="sm" onClick={handleExcel}>
        <FileSpreadsheet className="size-4" />
        Export Excel
      </Button>
    </div>
  );
}
