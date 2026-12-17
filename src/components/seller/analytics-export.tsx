"use client";

import { useState } from "react";
import { FileSpreadsheet, Loader2, Printer } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import type { SellerAnalytics } from "@/lib/seller-analytics";

function csvCell(value: string | number | null | undefined) {
  const text = value == null ? "" : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

function buildCsv(
  analytics: SellerAnalytics,
  t: (key: string) => string,
  d: (key: string) => string
) {
  const rows: (string | number | null | undefined)[][] = [
    [t("temoBaySellerAnalytics")],
    [t("range"), analytics.rangeLabel],
    [t("period"), analytics.periodLabel],
    [],
    [t("revenueStatistics")],
    [t("metric"), t("value")],
    [t("grossSalesBdt"), analytics.grossSales],
    [t("netSalesBdt"), analytics.netSales],
    [t("refundedBdt"), analytics.deductions],
    [t("deliveredRevenueBdt"), analytics.deliveredRevenue],
    [t("pendingRevenueBdt"), analytics.pendingRevenue],
    [t("averageOrderValueBdt"), analytics.averageOrderValue.toFixed(2)],
    [t("dailyAverageSalesBdt"), analytics.dailyAverage.toFixed(2)],
    [t("totalOrders"), analytics.totalOrders],
    [t("deliveredOrders"), analytics.deliveredOrders],
    [t("productsSold"), analytics.productsSold],
    [t("customers"), analytics.customers],
    [t("ordersPerCustomer"), analytics.ordersPerCustomer.toFixed(2)],
    [],
    [t("ordersByStatus")],
    [t("status"), t("orders")],
    [t("pending"), analytics.orderStatus.pending],
    [t("processing"), analytics.orderStatus.processing],
    [t("delivered"), analytics.orderStatus.delivered],
    [t("cancelledReturnedRefunded"), analytics.orderStatus.cancelled],
    [],
    [t("totalSalesChart")],
    [t("period"), t("netSalesBdt"), t("grossSalesBdt"), t("orders"), t("pending"), t("processing"), t("delivered")],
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
    [t("bestSellingProductsTop10")],
    [t("product"), t("priceBdt"), t("sold"), t("revenueBdt"), t("stock")],
    ...analytics.bestProducts.map((product) => [
      product.title,
      product.price,
      product.quantity,
      product.revenue,
      product.inStock ? t("inStock") : t("outOfStock"),
    ]),
    [],
    [t("salesByCategory")],
    [t("category"), t("revenueBdt"), t("quantity"), t("share")],
    ...analytics.categories.map((category) => [
      category.name,
      category.revenue,
      category.quantity,
      category.share.toFixed(2),
    ]),
    [],
    [t("conversionRate")],
    [t("customersVisitorsWithOrders"), analytics.customers],
    [t("totalOrders"), analytics.totalOrders],
    [t("deliveredOrders"), analytics.deliveredOrders],
    [t("deliveredConversionRate"), analytics.conversionRate.toFixed(2)],
    [],
    [d("revenueAnalytics")],
    [t("metric"), t("value")],
    [d("grossRevenue"), analytics.grossRevenue],
    [d("netRevenue"), analytics.netRevenue],
    [d("platformCommission"), analytics.platformCommission],
    [d("sellerEarnings"), analytics.sellerEarnings],
    [d("refundAmount"), analytics.refundAmount],
    [d("deliveryCharges"), analytics.deliveryCharges],
    [],
    [d("sellerAnalytics")],
    [d("totalSellers"), analytics.totalSellers],
    [d("activeSellers"), analytics.activeSellers],
    [d("pendingApprovals"), analytics.pendingApprovals],
    [d("topSeller"), analytics.topShopName],
    [d("sellerWiseRevenue"), analytics.netRevenue],
    [d("sellerPerformance"), analytics.conversionRate.toFixed(2)],
    [],
    [d("deliveryAnalytics")],
    [d("totalDeliveries"), analytics.deliveryTotal],
    [d("successfulDeliveries"), analytics.deliverySuccess],
    [d("failedDeliveries"), analytics.deliveryFailed],
    [d("rto"), analytics.deliveryRto],
    [d("deliverySuccessRate"), analytics.deliverySuccessRate.toFixed(2)],
    ...analytics.courierPerformance.map((c) => [d("courierPerformance"), `${c.partner}: ${c.count}`]),
    [],
    [d("refundReturnAnalytics")],
    [d("totalReturns"), analytics.returnTotal],
    [d("approvedReturns"), analytics.returnApproved],
    [d("rejectedReturns"), analytics.returnRejected],
    [d("pendingReturns"), analytics.returnPending],
    [d("totalRefund"), analytics.returnRefundAmount],
    [],
    [t("earningsAnalytics")],
    [t("metric"), t("value")],
    [t("grossSales"), analytics.grossSales],
    [d("platformCommission"), analytics.platformCommission],
    [t("refundDeduction"), analytics.refundAmount],
    [d("deliveryCharges"), analytics.deliveryCharges],
    [t("netEarnings"), analytics.netEarnings],
    [t("withdrawableBalance"), analytics.withdrawableBalance],
    [t("pendingWithdrawals"), analytics.pendingWithdrawals],
    [],
    [t("performanceAnalytics")],
    [t("orderCompletionRate"), analytics.orderCompletionRate.toFixed(2)],
    [d("cancellationRate"), analytics.totalOrders > 0 ? ((analytics.orderStatusBreakdown.cancelled / analytics.totalOrders) * 100).toFixed(2) : "0.00"],
    [d("returnRate"), analytics.totalOrders > 0 ? ((analytics.orderStatusBreakdown.returned / analytics.totalOrders) * 100).toFixed(2) : "0.00"],
    [d("deliverySuccessRate"), analytics.deliverySuccessRate.toFixed(2)],
    [],
    [d("customerAnalytics")],
    [t("totalCustomersLabel"), analytics.customers],
    [d("newCustomers"), analytics.newCustomers],
    [d("returningCustomers"), analytics.returningCustomers],
    [t("repeatPurchaseRate"), analytics.repeatPurchaseRate.toFixed(2)],
    [],
    [t("highestRevenue")],
    [t("product"), t("sold"), t("revenueBdt")],
    ...analytics.revenueProducts.map((product) => [product.title, product.quantity, product.revenue]),
    [],
    [t("lowPerforming")],
    [t("product"), t("sold"), t("revenueBdt")],
    ...analytics.lowProducts.map((product) => [product.title, product.quantity, product.revenue]),
  ];

  // বাংলা টেক্সট Excel-এ ঠিকভাবে দেখাতে UTF-8 BOM যোগ করা হয়েছে
  return `\uFEFF${rows.map((row) => row.map(csvCell).join(",")).join("\r\n")}`;
}

export function AnalyticsExport({ analytics }: { analytics: SellerAnalytics }) {
  const t = useTranslations("SellerAnalytics");
  const d = useTranslations("SellerDashboard");
  const [pdfBusy, setPdfBusy] = useState(false);

  const handlePdf = async () => {
    const node = document.getElementById("seller-analytics-report");
    if (!node || pdfBusy) return;
    setPdfBusy(true);
    // ফিল্টার/বাটনগুলো PDF-এ দেখাবে না
    const hidden = Array.from(node.querySelectorAll<HTMLElement>(".analytics-no-print"));
    const prevDisplay = hidden.map((el) => el.style.display);
    hidden.forEach((el) => {
      el.style.display = "none";
    });
    try {
      const { toCanvas } = await import("html-to-image");
      const { jsPDF } = await import("jspdf");
      // ১x১ স্বচ্ছ ছবি — CORS-ব্লকড প্রোডাক্ট ছবি থাকলেও ক্যাপচার ব্যর্থ হবে না
      const placeholder =
        "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";
      const canvas = await toCanvas(node, {
        cacheBust: true,
        pixelRatio: 2,
        backgroundColor: "#ffffff",
        imagePlaceholder: placeholder,
        width: node.offsetWidth,
        height: node.offsetHeight,
      });
      const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
      const pageW = 210;
      const pageH = 297;
      // এক পৃষ্ঠায় যে পরিমাণ ক্যানভাস-উচ্চতা ধরে
      const pageHeightPx = (canvas.width * pageH) / pageW;
      let offsetY = 0;
      let pageIndex = 0;
      while (offsetY < canvas.height) {
        const sliceH = Math.min(pageHeightPx, canvas.height - offsetY);
        const slice = document.createElement("canvas");
        slice.width = canvas.width;
        slice.height = Math.ceil(sliceH);
        const ctx = slice.getContext("2d");
        if (!ctx) break;
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, slice.width, slice.height);
        ctx.drawImage(canvas, 0, offsetY, canvas.width, sliceH, 0, 0, canvas.width, sliceH);
        const imgData = slice.toDataURL("image/jpeg", 0.92);
        if (pageIndex > 0) pdf.addPage();
        const imgH = (sliceH * pageW) / canvas.width;
        pdf.addImage(imgData, "JPEG", 0, 0, pageW, imgH);
        offsetY += sliceH;
        pageIndex += 1;
      }
      const stamp = new Date().toISOString().slice(0, 10);
      pdf.save(`temobay-seller-analytics-${analytics.range}-${stamp}.pdf`);
    } finally {
      hidden.forEach((el, i) => {
        el.style.display = prevDisplay[i] ?? "";
      });
      setPdfBusy(false);
    }
  };

  const handleExcel = () => {
    const blob = new Blob([buildCsv(analytics, t, d)], { type: "text/csv;charset=utf-8;" });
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
      <Button type="button" variant="outline" size="sm" onClick={handlePdf} disabled={pdfBusy}>
        {pdfBusy ? <Loader2 className="size-4 animate-spin" /> : <Printer className="size-4" />}
        {t("exportPdf")}
      </Button>
      <Button type="button" variant="outline" size="sm" onClick={handleExcel}>
        <FileSpreadsheet className="size-4" />
        {t("exportExcel")}
      </Button>
    </div>
  );
}
