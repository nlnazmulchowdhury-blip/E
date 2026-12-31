"use client";

import { useState, useRef } from "react";
import * as XLSX from "xlsx";
import { useTranslations } from "next-intl";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  CircleAlert,
  Download,
  FileSpreadsheet,
  FileWarning,
  RotateCcw,
  UploadCloud,
  XCircle,
} from "lucide-react";
import { bulkCreateProducts, type BulkProductRow } from "@/lib/actions/seller";
import { Button } from "@/components/ui/button";
import { cn } from "cn";

const HEADERS = [
  "Product Name",
  "Category",
  "Brand",
  "MRP",
  "Selling Price",
  "Stock",
  "SKU",
  "Weight (gram)",
  "Description",
  "Image URL 1",
  "Image URL 2",
  "Variant",
];

type RowStatus = "ok" | "warning" | "error";

type ParsedRow = {
  row: number;
  cells: string[];
  status: RowStatus;
  errors: string[];
  warnings: string[];
};

type Props = { categories?: string[] };

export function BulkProductUpload({ categories = [] }: Props) {
  const t = useTranslations("SellerBulkUpload");
  const [dragOver, setDragOver] = useState(false);
  const [rows, setRows] = useState<ParsedRow[]>([]);
  const [fileName, setFileName] = useState("");
  const [fileError, setFileError] = useState("");
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [createdCount, setCreatedCount] = useState(0);
  const [uploadErrors, setUploadErrors] = useState<{ row: number; message: string }[]>([]);
  const [finished, setFinished] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  function downloadTemplate() {
    const ws = XLSX.utils.aoa_to_sheet([HEADERS]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Products");
    XLSX.writeFile(wb, "product-bulk-template.xlsx");
  }

  function downloadSample() {
    const sample = [
      HEADERS,
      ["WGP Mini UPS - 12V", "Electronics", "WGP", 1800, 1550, 20, "WGP-UPS-01", 500, "মিনি UPS, 12V আউটপুট", "https://example.com/img1.jpg", "https://example.com/img2.jpg", "Black"],
      ["Cotton T-Shirt", "Fashion", "Generic", 500, 399, 50, "", 200, "100% cotton t-shirt", "https://example.com/t1.jpg", "", "M"],
      ["Rice 5kg", "Grocery", "", 600, 580, 100, "RICE-5KG", 5000, "Premium rice 5kg", "", "", ""],
    ];
    const ws = XLSX.utils.aoa_to_sheet(sample);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Products");
    XLSX.writeFile(wb, "product-bulk-sample.xlsx");
  }

  function resetFile() {
    setRows([]);
    setFileName("");
    setFileError("");
    setFinished(false);
    setUploadErrors([]);
    setCreatedCount(0);
    setProgress({ done: 0, total: 0 });
    if (fileRef.current) fileRef.current.value = "";
  }

  async function parseFile(f: File) {
    setFileError("");
    if (f.size > 5 * 1024 * 1024) {
      setFileError(t("errFileTooBig"));
      return;
    }
    const buf = await f.arrayBuffer();
    let wb: XLSX.WorkBook;
    try {
      wb = XLSX.read(buf, { type: "array" });
    } catch {
      setFileError(t("errReadFailed"));
      return;
    }
    const sheet = wb.Sheets[wb.SheetNames[0]];
    const aoa = XLSX.utils.sheet_to_json<any[]>(sheet, { header: 1, defval: "" });
    const dataRows = aoa.slice(1).filter((r) => (r || []).some((c) => String(c).trim() !== ""));
    if (dataRows.length > 1000) {
      setFileError(t("errTooManyRows"));
      return;
    }
    if (dataRows.length === 0) {
      setFileError(t("errNoData"));
      return;
    }

    // sku duplicate within file
    const skuCounts = new Map<string, number>();
    dataRows.forEach((r) => {
      const sku = String(r[6] ?? "").trim();
      if (sku) skuCounts.set(sku, (skuCounts.get(sku) || 0) + 1);
    });

    const parsed: ParsedRow[] = dataRows.map((r, i) => {
      const cells = HEADERS.map((_, idx) => String(r[idx] ?? "").trim());
      const [title, category, , mrp, price, stock, sku, weightG, description, img1, img2] = cells;
      const errors: string[] = [];
      const warnings: string[] = [];

      if (!title) errors.push("Product Name খালি");
      const priceNum = Number(price);
      if (!Number.isFinite(priceNum) || priceNum <= 0 || price === "") errors.push("Selling Price 0 / খালি হইতে পারবো না");
      const mrpNum = mrp ? Number(mrp) : null;
      if (mrp && !Number.isFinite(mrpNum as number)) errors.push("MRP সংখ্যায় দিন");
      if (mrpNum !== null && priceNum > (mrpNum as number)) errors.push("বেচা দাম MRP এর থেকে বেশি হইতে পারবো না");
      const stockNum = Number(stock);
      if (!Number.isInteger(stockNum) || stock === "" || stockNum < 0) errors.push("Stock মাইনাস / খালি হইতে পারবো না");
      if (!category) errors.push("Category দিন");
      else if (!categories.includes(category)) errors.push("Category সাইটে নাই");
      if (!description) errors.push("Description খালি");
      if (weightG && !Number.isFinite(Number(weightG))) errors.push("Weight সংখ্যায় দিন");
      if (sku && (skuCounts.get(sku) || 0) > 1) errors.push("এই SKU আগেই আছে");
      const imageUrls = [img1, img2].filter(Boolean);
      imageUrls.forEach((u) => {
        if (!/^https?:\/\//i.test(u)) warnings.push("Image URL খুলতেছে না");
      });
      if (imageUrls.length === 0) warnings.push("ছবি নাই — Draft হিসাবে সেভ হবে");

      const status: RowStatus = errors.length > 0 ? "error" : warnings.length > 0 ? "warning" : "ok";
      return { row: i + 2, cells, status, errors, warnings };
    });

    setFileName(f.name);
    setRows(parsed);
    setFinished(false);
    setUploadErrors([]);
    setCreatedCount(0);
    setProgress({ done: 0, total: 0 });
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragOver(false);
    const f = e.dataTransfer.files?.[0];
    if (f) parseFile(f);
  }

  const okCount = rows.filter((r) => r.status === "ok").length;
  const warnCount = rows.filter((r) => r.status === "warning").length;
  const errCount = rows.filter((r) => r.status === "error").length;
  const validRows = rows.filter((r) => r.status !== "error");

  async function handleUpload() {
    setUploading(true);
    setFinished(false);
    setUploadErrors([]);
    setCreatedCount(0);
    const total = validRows.length;
    setProgress({ done: 0, total });

    const chunkSize = 10;
    let processed = 0;
    let created = 0;
    const allErrors: { row: number; message: string }[] = [];

    for (let i = 0; i < validRows.length; i += chunkSize) {
      const chunk = validRows.slice(i, i + chunkSize);
      const payload: BulkProductRow[] = chunk.map((r) => ({
        row: r.row,
        title: r.cells[0],
        category: r.cells[1],
        brand: r.cells[2],
        mrp: r.cells[3],
        price: r.cells[4],
        stock: r.cells[5],
        sku: r.cells[6],
        weightG: r.cells[7],
        description: r.cells[8],
        image1: r.cells[9],
        image2: r.cells[10],
        variant: r.cells[11],
      }));
      const res = await bulkCreateProducts(payload);
      created += res.created;
      allErrors.push(...res.errors);
      processed += chunk.length;
      setProgress({ done: processed, total });
      setCreatedCount(created);
      setUploadErrors([...allErrors]);
    }

    setUploading(false);
    setFinished(true);
  }

  function downloadErrorReport() {
    const errRows = rows.filter((r) => r.status === "error");
    const data = [
      [...HEADERS, "Error Reason"],
      ...errRows.map((r) => [...r.cells, r.errors.join("; ")]),
    ];
    const ws = XLSX.utils.aoa_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Errors");
    XLSX.writeFile(wb, "bulk-upload-errors.xlsx");
  }

  if (finished) {
    return (
      <div className="space-y-4">
        <div className="rounded-2xl border bg-card p-6 text-center shadow-sm">
          <CheckCircle2 className="mx-auto size-10 text-success-hover" aria-hidden="true" />
          <h2 className="mt-3 text-lg font-semibold">{t("successTitle", { count: createdCount })}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{t("successNote")}</p>
        </div>

        {uploadErrors.length > 0 && (
          <div className="rounded-2xl border border-danger/30 bg-danger-soft p-4">
            <p className="flex items-center gap-2 text-sm font-semibold text-danger">
              <AlertTriangle className="size-4" aria-hidden="true" />
              {t("successErrors", { count: uploadErrors.length })}
            </p>
            <ul className="mt-2 max-h-56 space-y-1 overflow-auto text-xs text-danger">
              {uploadErrors.map((e, i) => (
                <li key={i}>
                  {t("lineNo", { row: e.row })}: {e.message}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex flex-wrap gap-3">
          <Button asChild>
            <Link href="/seller/products">{t("viewProducts")}</Link>
          </Button>
          <Button type="button" variant="outline" onClick={resetFile}>
            <RotateCcw className="size-4" />
            {t("uploadAnother")}
          </Button>
        </div>
      </div>
    );
  }

  const percent = progress.total ? Math.round((progress.done / progress.total) * 100) : 0;

  return (
    <div className="space-y-5">
      {/* ধাপ ১: টেমপ্লেট */}
      <section className="rounded-2xl border bg-card p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="size-5 shrink-0 text-primary-hover" aria-hidden="true" />
            <h2 className="text-sm font-semibold sm:text-base">{t("templateTitle")}</h2>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" onClick={downloadTemplate}>
              <Download className="size-4" />
              {t("downloadTemplate")}
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={downloadSample}>
              <Download className="size-4" />
              {t("downloadSample")}
            </Button>
          </div>
        </div>
      </section>

      {/* ধাপ ২: ফাইল */}
      <section className="rounded-2xl border bg-card p-5 shadow-sm">
        <h2 className="mb-3 text-sm font-semibold sm:text-base">{t("uploadTitle")}</h2>

        {rows.length === 0 ? (
          <div
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") fileRef.current?.click();
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}
            onClick={() => fileRef.current?.click()}
            className={cn(
              "flex min-h-[180px] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center transition-colors",
              dragOver
                ? "border-primary bg-primary-soft/60"
                : "border-muted-foreground/25 bg-muted/20 hover:border-primary-hover hover:bg-primary-soft/30"
            )}
          >
            <UploadCloud className="size-8 text-primary-hover" aria-hidden="true" />
            <p className="mt-3 text-sm font-medium">{t("dropTitle")}</p>
            <p className="mt-1 text-xs text-muted-foreground">{t("dropHint")}</p>
            <span className="mt-3 inline-flex items-center rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground">
              {t("browseFile")}
            </span>
            <p className="mt-2 text-[11px] text-muted-foreground">{t("limits")}</p>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-muted/30 px-4 py-3">
            <div className="flex min-w-0 items-center gap-3">
              <FileSpreadsheet className="size-6 shrink-0 text-primary-hover" aria-hidden="true" />
              <div className="min-w-0">
                <p className="wrap-anywhere text-sm font-medium">{fileName}</p>
                <p className="text-xs text-muted-foreground">{t("rowCount", { count: rows.length })}</p>
              </div>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={resetFile} disabled={uploading}>
              <RotateCcw className="size-4" />
              {t("changeFile")}
            </Button>
          </div>
        )}

        {fileError && (
          <p className="mt-3 flex items-center gap-2 rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">
            <CircleAlert className="size-4 shrink-0" aria-hidden="true" />
            {fileError}
          </p>
        )}

        <input
          ref={fileRef}
          type="file"
          accept=".xlsx,.xls,.csv"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) parseFile(f);
          }}
        />
      </section>

      {rows.length > 0 && (
        <>
          {/* সারসংক্ষেপ */}
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="flex items-center gap-3 rounded-2xl border bg-card p-4 shadow-sm">
              <CheckCircle2 className="size-6 shrink-0 text-success-hover" aria-hidden="true" />
              <div>
                <p className="text-xs font-medium text-muted-foreground">{t("summaryOk")}</p>
                <p className="text-xl font-bold leading-tight text-success-hover tabular-nums">{okCount}</p>
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-2xl border bg-card p-4 shadow-sm">
              <AlertTriangle className="size-6 shrink-0 text-primary-hover" aria-hidden="true" />
              <div>
                <p className="text-xs font-medium text-muted-foreground">{t("summaryWarning")}</p>
                <p className="text-xl font-bold leading-tight text-foreground tabular-nums">{warnCount}</p>
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-2xl border bg-card p-4 shadow-sm">
              <XCircle className="size-6 shrink-0 text-danger" aria-hidden="true" />
              <div>
                <p className="text-xs font-medium text-muted-foreground">{t("summaryError")}</p>
                <p className="text-xl font-bold leading-tight text-danger tabular-nums">{errCount}</p>
              </div>
            </div>
          </div>

          {/* ভুলের তালিকা */}
          {errCount > 0 && (
            <section className="overflow-hidden rounded-2xl border bg-card shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3.5">
                <h2 className="flex items-center gap-2 text-sm font-semibold sm:text-base">
                  <FileWarning className="size-4 text-danger" aria-hidden="true" />
                  {t("errorsTitle")}
                </h2>
                <Button type="button" variant="outline" size="sm" onClick={downloadErrorReport}>
                  <Download className="size-4" />
                  {t("downloadErrorReport")}
                </Button>
              </div>
              <div className="max-h-72 overflow-auto">
                <table className="w-full text-xs sm:text-sm">
                  <thead className="sticky top-0 bg-muted/70 text-left text-[11px] uppercase tracking-wide text-muted-foreground backdrop-blur">
                    <tr>
                      <th className="px-4 py-2.5 font-medium">{t("colLine")}</th>
                      <th className="px-3 py-2.5 font-medium">{t("colProduct")}</th>
                      <th className="px-4 py-2.5 font-medium">{t("colIssue")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {rows
                      .filter((r) => r.status === "error")
                      .map((r) => (
                        <tr key={r.row} className="bg-danger-soft/40">
                          <td className="whitespace-nowrap px-4 py-2.5 font-medium tabular-nums">{r.row}</td>
                          <td className="wrap-anywhere px-3 py-2.5">{r.cells[0] || "—"}</td>
                          <td className="wrap-anywhere px-4 py-2.5 text-danger">{r.errors.join("; ")}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {uploading && (
            <div className="rounded-2xl border bg-card p-4 shadow-sm">
              <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                <span>{t("uploading")}</span>
                <span className="tabular-nums">{percent}%</span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${percent}%` }} />
              </div>
              <p className="mt-2 text-xs text-muted-foreground tabular-nums">
                {progress.done} / {progress.total}
              </p>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" onClick={handleUpload} disabled={uploading || validRows.length === 0}>
              <UploadCloud className="size-4" />
              {uploading ? t("uploading") : t("uploadButton", { count: validRows.length })}
            </Button>
            {errCount > 0 && (
              <p className="text-xs text-muted-foreground">{t("errorSkipNote", { count: errCount })}</p>
            )}
          </div>
        </>
      )}
    </div>
  );
}
