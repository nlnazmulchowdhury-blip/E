"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FileText } from "lucide-react";
import { formatBDT } from "@/lib/format";
import type { InvoiceViewData } from "@/components/seller/invoice-view";

const W = 800;
const PAD = 48;
const COL_QTY = 70;
const COL_PRICE = 110;
const COL_TOTAL = 120;
const COLOR_TEXT = "#1F2937";
const COLOR_MUTED = "#6b7280";
const COLOR_BORDER = "#e5e7eb";
const COLOR_SOFT_BG = "#f9fafb";
const COLOR_PRIMARY = "#f59e0b";

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const lines: string[] = [];
  let line = "";
  for (const ch of text) {
    const test = line + ch;
    if (line && ctx.measureText(test).width > maxWidth) {
      lines.push(line);
      line = ch;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines.length ? lines : [""];
}

async function renderInvoiceImage(data: InvoiceViewData): Promise<{
  dataUrl: string;
  width: number;
  height: number;
}> {
  if (typeof document !== "undefined" && document.fonts?.ready) {
    await document.fonts.ready;
  }
  const fontFamily = getComputedStyle(document.body).fontFamily || "sans-serif";
  const font = (size: number, weight = 400) => `${weight} ${size}px ${fontFamily}`;

  const measure = document.createElement("canvas").getContext("2d")!;
  const itemMaxW = W - PAD * 2 - COL_QTY - COL_PRICE - COL_TOTAL;
  measure.font = font(15, 600);
  const itemRows = data.items.map((it) => ({
    ...it,
    lines: wrapText(measure, it.title, itemMaxW),
  }));
  measure.font = font(15);
  const addressLines = wrapText(measure, data.customerAddress ?? "—", 300);

  let y = 0;
  const headerH = 116;
  const infoH = 152;
  const tableHeadH = 40;
  const rowsH = itemRows.reduce((sum, r) => sum + Math.max(48, r.lines.length * 22 + 26), 0);
  const totalsH = 128;
  const height = headerH + infoH + tableHeadH + rowsH + totalsH + PAD;

  const scale = 2;
  const canvas = document.createElement("canvas");
  canvas.width = W * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(scale, scale);
  ctx.textBaseline = "alphabetic";

  // Background
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, W, height);

  // Header band
  ctx.fillStyle = COLOR_SOFT_BG;
  ctx.fillRect(0, 0, W, headerH);
  y = PAD;

  ctx.fillStyle = COLOR_TEXT;
  ctx.font = font(22, 700);
  ctx.fillText(data.shopName, PAD, y);
  y += 26;

  ctx.fillStyle = COLOR_MUTED;
  ctx.font = font(14);
  ctx.fillText(`TIN/GST: ${data.tinNumber ?? "—"}`, PAD, y);
  y += 20;
  if (data.shopAddress) {
    for (const line of wrapText(ctx, data.shopAddress, 380)) {
      ctx.fillText(line, PAD, y);
      y += 20;
    }
  }

  // INVOICE badge
  ctx.font = font(13, 700);
  const badgeW = 108;
  const badgeH = 30;
  const badgeX = W - PAD - badgeW;
  const badgeY = PAD - 14;
  ctx.fillStyle = "#fef3c7";
  ctx.beginPath();
  ctx.roundRect(badgeX, badgeY, badgeW, badgeH, 15);
  ctx.fill();
  ctx.fillStyle = COLOR_PRIMARY;
  ctx.textAlign = "center";
  ctx.fillText("INVOICE", badgeX + badgeW / 2, badgeY + 20);
  ctx.textAlign = "left";

  // Divider
  ctx.strokeStyle = COLOR_BORDER;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, headerH);
  ctx.lineTo(W, headerH);
  ctx.stroke();

  // Order info + customer
  y = headerH + 34;
  ctx.font = font(12, 700);
  ctx.fillStyle = COLOR_MUTED;
  ctx.fillText("অর্ডার তথ্য", PAD, y);
  ctx.fillText("ক্রেতা", PAD + 400, y);
  y += 24;

  ctx.font = font(15);
  ctx.fillStyle = COLOR_MUTED;
  ctx.fillText("নম্বর:", PAD, y);
  ctx.fillStyle = COLOR_TEXT;
  ctx.font = font(15, 600);
  ctx.fillText(data.orderNumber, PAD + 52, y);
  ctx.font = font(15, 600);
  ctx.fillText(data.customerName, PAD + 400, y);
  y += 24;

  ctx.fillStyle = COLOR_MUTED;
  ctx.font = font(15);
  ctx.fillText("তারিখ:", PAD, y);
  ctx.fillStyle = COLOR_TEXT;
  ctx.font = font(15, 600);
  ctx.fillText(data.date, PAD + 52, y);
  ctx.fillStyle = COLOR_MUTED;
  ctx.font = font(15);
  addressLines.forEach((line, i) => {
    ctx.fillText(line, PAD + 400, y + i * 22);
  });
  if (data.parentOrderNumber) {
    y += 24;
    ctx.fillStyle = COLOR_MUTED;
    ctx.font = font(15);
    ctx.fillText("মূল অর্ডার:", PAD, y);
    ctx.fillStyle = COLOR_TEXT;
    ctx.font = font(15, 600);
    ctx.fillText(data.parentOrderNumber, PAD + 82, y);
  }

  // Table header
  const tableTop = headerH + infoH;
  ctx.fillStyle = COLOR_SOFT_BG;
  ctx.fillRect(0, tableTop, W, tableHeadH);
  ctx.strokeStyle = COLOR_BORDER;
  ctx.beginPath();
  ctx.moveTo(0, tableTop);
  ctx.lineTo(W, tableTop);
  ctx.moveTo(0, tableTop + tableHeadH);
  ctx.lineTo(W, tableTop + tableHeadH);
  ctx.stroke();

  ctx.fillStyle = COLOR_MUTED;
  ctx.font = font(12, 700);
  const thY = tableTop + 25;
  ctx.fillText("পণ্য", PAD, thY);
  ctx.textAlign = "center";
  ctx.fillText("পরিমাণ", W - PAD - COL_TOTAL - COL_PRICE - COL_QTY / 2, thY);
  ctx.textAlign = "right";
  ctx.fillText("দাম", W - PAD - COL_TOTAL, thY);
  ctx.fillText("মোট", W - PAD, thY);
  ctx.textAlign = "left";

  // Items
  y = tableTop + tableHeadH;
  for (const row of itemRows) {
    const rowH = Math.max(48, row.lines.length * 22 + 26);
    ctx.fillStyle = COLOR_TEXT;
    ctx.font = font(15, 600);
    row.lines.forEach((line, i) => {
      ctx.fillText(line, PAD, y + 30 + i * 22);
    });
    ctx.font = font(15);
    ctx.fillStyle = COLOR_MUTED;
    ctx.textAlign = "center";
    ctx.fillText(String(row.quantity), W - PAD - COL_TOTAL - COL_PRICE - COL_QTY / 2, y + 30);
    ctx.textAlign = "right";
    ctx.fillText(formatBDT(row.price), W - PAD - COL_TOTAL, y + 30);
    ctx.fillStyle = COLOR_TEXT;
    ctx.font = font(15, 600);
    ctx.fillText(formatBDT(row.price * row.quantity), W - PAD, y + 30);
    ctx.textAlign = "left";

    y += rowH;
    ctx.strokeStyle = COLOR_BORDER;
    ctx.beginPath();
    ctx.moveTo(PAD, y + 0.5);
    ctx.lineTo(W - PAD, y + 0.5);
    ctx.stroke();
  }

  // Totals
  ctx.fillStyle = COLOR_SOFT_BG;
  ctx.fillRect(0, y, W, height - y);
  ctx.strokeStyle = COLOR_BORDER;
  ctx.beginPath();
  ctx.moveTo(0, y);
  ctx.lineTo(W, y);
  ctx.stroke();

  const totalX = PAD + 400;
  const valueX = W - PAD;
  y += 38;

  ctx.font = font(15);
  ctx.fillStyle = COLOR_MUTED;
  ctx.fillText("সাবটোটাল", totalX, y);
  ctx.fillStyle = COLOR_TEXT;
  ctx.font = font(15, 600);
  ctx.textAlign = "right";
  ctx.fillText(formatBDT(data.subtotal), valueX, y);
  y += 26;

  ctx.textAlign = "left";
  ctx.font = font(15);
  ctx.fillStyle = COLOR_MUTED;
  ctx.fillText("ডেলিভারি চার্জ", totalX, y);
  ctx.fillStyle = COLOR_TEXT;
  ctx.font = font(15, 600);
  ctx.textAlign = "right";
  ctx.fillText(formatBDT(data.shipping), valueX, y);
  y += 18;

  ctx.strokeStyle = COLOR_BORDER;
  ctx.beginPath();
  ctx.moveTo(totalX, y);
  ctx.lineTo(valueX, y);
  ctx.stroke();
  y += 28;

  ctx.textAlign = "left";
  ctx.font = font(18, 700);
  ctx.fillStyle = COLOR_TEXT;
  ctx.fillText("সর্বমোট", totalX, y);
  ctx.fillStyle = COLOR_PRIMARY;
  ctx.textAlign = "right";
  ctx.fillText(formatBDT(data.total), valueX, y);

  return { dataUrl: canvas.toDataURL("image/jpeg", 0.92), width: W, height };
}

export function InvoiceDownloadButton({
  data,
}: {
  data: InvoiceViewData;
}) {
  const [busy, setBusy] = useState(false);

  async function handle() {
    if (busy) return;
    setBusy(true);
    try {
      const [{ jsPDF }, img] = await Promise.all([
        import("jspdf"),
        renderInvoiceImage(data),
      ]);
      const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      const margin = 10;
      const maxW = pageW - margin * 2;
      const maxH = pageH - margin * 2;
      const ratio = Math.min(maxW / img.width, maxH / img.height, 1);
      const w = img.width * ratio;
      const h = img.height * ratio;
      pdf.addImage(img.dataUrl, "JPEG", (pageW - w) / 2, margin, w, h);
      pdf.save(`invoice-${data.orderNumber}.pdf`);
    } catch (error) {
      console.error("Invoice download failed", error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button type="button" size="sm" variant="outline" onClick={handle} disabled={busy}>
      <FileText className="size-3.5" />
      {busy ? "..." : "Download Invoice"}
    </Button>
  );
}
