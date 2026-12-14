"use client";

import { FileSpreadsheet, Printer } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";

export type ExportTable = {
  title: string;
  headers: string[];
  rows: (string | number)[][];
};

function csvCell(value: string | number | null | undefined) {
  const text = value == null ? "" : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

export function ReportsExport({
  fileName,
  shopName,
  reportLabel,
  periodLabel,
  kpis,
  tables,
}: {
  fileName: string;
  shopName: string;
  reportLabel: string;
  periodLabel: string;
  kpis: { label: string; value: string }[];
  tables: ExportTable[];
}) {
  const t = useTranslations("SellerReports");
  const handleExcel = () => {
    const rows: (string | number)[][] = [
      [`${shopName} — ${reportLabel}`],
      ["Period", periodLabel],
      [],
      ["Summary"],
      ["Metric", "Value"],
      ...kpis.map((kpi) => [kpi.label, kpi.value]),
    ];

    for (const table of tables) {
      rows.push([], [table.title], table.headers, ...table.rows);
    }

    // বাংলা টেক্সট Excel-এ ঠিক দেখাতে UTF-8 BOM যোগ করা হয়েছে
    const csv = `\uFEFF${rows.map((row) => row.map(csvCell).join(",")).join("\r\n")}`;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${fileName}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="reports-no-print flex flex-wrap gap-2">
      <Button type="button" variant="outline" size="sm" onClick={() => window.print()}>
        <Printer className="size-4" />
        {t("downloadPdf")}
      </Button>
      <Button type="button" variant="outline" size="sm" onClick={handleExcel}>
        <FileSpreadsheet className="size-4" />
        {t("downloadExcel")}
      </Button>
    </div>
  );
}
