"use client";

import { useState, useRef } from "react";
import * as XLSX from "xlsx";
import { bulkCreateProducts, type BulkProductRow } from "@/lib/actions/seller";
import { Button } from "@/components/ui/button";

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
  const [file, setFile] = useState<File | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [rows, setRows] = useState<ParsedRow[]>([]);
  const [fileName, setFileName] = useState("");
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

  async function parseFile(f: File) {
    if (f.size > 5 * 1024 * 1024) {
      alert("ফাইল 5MB এর বেশি হতে পারবে না");
      return;
    }
    const buf = await f.arrayBuffer();
    let wb: XLSX.WorkBook;
    try {
      wb = XLSX.read(buf, { type: "array" });
    } catch {
      alert("ফাইল পড়া যায়নি");
      return;
    }
    const sheet = wb.Sheets[wb.SheetNames[0]];
    const aoa = XLSX.utils.sheet_to_json<any[]>(sheet, { header: 1, defval: "" });
    const dataRows = aoa.slice(1).filter((r) => (r || []).some((c) => String(c).trim() !== ""));
    if (dataRows.length > 1000) {
      alert("সর্বোচ্চ ১০০০ লাইন");
      return;
    }
    if (dataRows.length === 0) {
      alert("ডাটা নেই");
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
      const [title, category, brand, mrp, price, stock, sku, weightG, description, img1, img2] = cells;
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

    setFile(f);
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
      <div className="space-y-4 rounded-xl border bg-card p-6">
        <p className="text-lg font-semibold text-success-hover">
          ✅ Success! {createdCount}টা প্রোডাক্ট Upload হইছে
        </p>
        {uploadErrors.length > 0 && (
          <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
            {uploadErrors.length}টা লাইনে ভুল হইছে
            <ul className="mt-2 space-y-1 text-xs">
              {uploadErrors.map((e, i) => (
                <li key={i}>{e.row} নম্বর লাইন: {e.message}</li>
              ))}
            </ul>
          </div>
        )}
        <Button asChild>
          <a href="/seller/products">View Products</a>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        <Button type="button" variant="outline" onClick={downloadTemplate}>
          Download Template (.xlsx)
        </Button>
        <Button type="button" variant="outline" onClick={downloadSample}>
          Download Sample (3টা উদাহরণসহ)
        </Button>
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        className={`flex min-h-[160px] cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 text-center ${
          dragOver ? "border-primary bg-primary/5" : "border-muted-foreground/30"
        }`}
        onClick={() => fileRef.current?.click()}
      >
        <p className="text-sm font-medium">Excel ফাইল এখানে দাও</p>
        <p className="mt-1 text-xs text-muted-foreground">.xlsx / .csv, Max 5MB, Max 1000 লাইন</p>
        {fileName && <p className="mt-2 text-xs">{fileName}</p>}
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
      </div>

      {rows.length > 0 && (
        <>
          <div className="flex flex-wrap gap-4 text-sm">
            <span className="text-success-hover">✅ {okCount}টা ঠিক আছে</span>
            <span className="text-danger-hover">❌ {errCount}টা ভুল</span>
            <span className="text-warning-hover">⚠️ {warnCount}টা Warning</span>
          </div>

          {errCount > 0 && (
            <>
              <div className="max-h-64 overflow-auto rounded-lg border">
                <table className="w-full text-xs">
                  <thead className="bg-muted">
                    <tr>
                      <th className="p-2 text-left">লাইন</th>
                      <th className="p-2 text-left">Product Name</th>
                      <th className="p-2 text-left">ভুল</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows
                      .filter((r) => r.status === "error")
                      .map((r) => (
                        <tr key={r.row} className="border-t bg-danger-soft">
                          <td className="p-2">{r.row}</td>
                          <td className="p-2">{r.cells[0]}</td>
                          <td className="p-2 text-danger-hover">{r.errors.join("; ")}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
              <Button type="button" variant="outline" onClick={downloadErrorReport}>
                Download Error Report
              </Button>
            </>
          )}

          {uploading && (
            <div className="space-y-2">
              <div className="h-2 w-full overflow-hidden rounded bg-muted">
                <div
                  className="h-full bg-primary transition-all"
                  style={{ width: `${progress.total ? (progress.done / progress.total) * 100 : 0}%` }}
                />
              </div>
              <p className="text-xs text-muted-foreground">
                {progress.done} / {progress.total} ({progress.total ? Math.round((progress.done / progress.total) * 100) : 0}%)
              </p>
            </div>
          )}

          <div className="flex gap-3">
            <Button type="button" onClick={handleUpload} disabled={uploading || validRows.length === 0}>
              {uploading ? "Upload হচ্ছে..." : `Upload ${validRows.length} Products`}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
