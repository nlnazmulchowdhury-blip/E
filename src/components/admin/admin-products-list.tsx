"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ChevronDown,
  EyeOff,
  Filter,
  MoreVertical,
  Pencil,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export type ProductStatus = "APPROVED" | "PENDING" | "REJECTED" | "INACTIVE";

export type AdminProductRow = {
  id: string;
  title: string;
  image: string;
  category: string;
  price: string;
  stock: number;
  status: ProductStatus;
  setStatus: (status: "APPROVED" | "REJECTED" | "INACTIVE") => Promise<void>;
  remove: () => Promise<void>;
};

const STATUS_LABELS: Record<ProductStatus, string> = {
  PENDING: "অনুমোদন অপেক্ষায়",
  APPROVED: "অনুমোদিত",
  REJECTED: "বাতিল",
  INACTIVE: "নিষ্ক্রিয়",
};

const STATUS_ORDER: ProductStatus[] = ["APPROVED", "PENDING", "REJECTED", "INACTIVE"];

// ক্যাটাগরি চিপের প্যাস্টেল রঙ — নাম থেকে স্থিরভাবে বেছে নেওয়া হয়
const CHIP_STYLES = [
  "bg-[#e8f0fe] text-[#1a56b0]",
  "bg-[#fdf0cf] text-[#8a5a00]",
  "bg-[#efe9fe] text-[#5b3ea8]",
  "bg-[#e0f4ee] text-[#0f6b52]",
  "bg-[#fde9e9] text-[#a12424]",
];

function chipStyle(name: string) {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  return CHIP_STYLES[hash % CHIP_STYLES.length];
}

function stockStyle(stock: number) {
  if (stock <= 0) return "bg-[#fee2e2] text-[#b91c1c]";
  if (stock < 10) return "bg-[#fef3c7] text-[#92600a]";
  return "bg-[#dcfce7] text-[#166534]";
}

// ফোনে ক্যাটাগরি কলাম নেই, তাই চিপটা প্রোডাক্ট নামের নিচে দেখানো হয়
const ROW_GRID =
  "grid grid-cols-[minmax(0,1fr)_66px_42px_26px] items-center gap-2 px-3 py-3 sm:grid-cols-[minmax(0,1fr)_132px_88px_58px_26px] sm:gap-3 sm:px-4 lg:grid-cols-[minmax(0,1fr)_150px_96px_64px_92px_26px]";

export function AdminProductsList({
  rows,
  totalCount,
}: {
  rows: AdminProductRow[];
  totalCount: number;
}) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<ProductStatus | "ALL">("ALL");
  const [filterOpen, setFilterOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((row) => {
      if (status !== "ALL" && row.status !== status) return false;
      if (!q) return true;
      return (
        row.title.toLowerCase().includes(q) || row.category.toLowerCase().includes(q)
      );
    });
  }, [rows, query, status]);

  const run = (fn: () => Promise<void>) => {
    startTransition(async () => {
      await fn();
    });
  };

  return (
    <div>
      {/* সার্চ + ফিল্টার */}
      <div className="mb-5 flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="প্রোডাক্ট খুঁজুন..."
            aria-label="প্রোডাক্ট খুঁজুন"
            className="h-11 w-full rounded-full border border-input bg-background pr-9 pl-9 text-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="সার্চ মুছুন"
              className="absolute top-1/2 right-2.5 flex size-6 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>

        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => setFilterOpen((v) => !v)}
            aria-expanded={filterOpen}
            aria-label="ফিল্টার"
            className={cn(
              "flex h-11 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition-colors",
              status === "ALL"
                ? "border-input bg-background hover:bg-muted"
                : "border-primary bg-primary/10 text-foreground"
            )}
          >
            <Filter className="size-4" />
            <span className="hidden sm:inline">ফিল্টার</span>
            <ChevronDown className="size-3.5 text-muted-foreground" />
          </button>

          {filterOpen && (
            <>
              <div
                aria-hidden
                onClick={() => setFilterOpen(false)}
                className="fixed inset-0 z-10"
              />
              <div className="absolute right-0 z-20 mt-2 w-52 overflow-hidden rounded-xl border bg-popover p-1 shadow-lg">
                <p className="px-2.5 py-1.5 text-xs font-medium text-muted-foreground">
                  স্ট্যাটাস অনুযায়ী
                </p>
                {(["ALL", ...STATUS_ORDER] as const).map((value) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => {
                      setStatus(value);
                      setFilterOpen(false);
                    }}
                    className={cn(
                      "flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-sm transition-colors hover:bg-muted",
                      status === value && "font-semibold"
                    )}
                  >
                    {value === "ALL" ? "সব প্রোডাক্ট" : STATUS_LABELS[value]}
                    {status === value && <CheckCircle2 className="size-4 text-primary" />}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* সেকশন শিরোনাম */}
      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="h-5 w-1.5 rounded-full bg-primary" />
          <h2 className="text-lg font-bold">সব প্রোডাক্ট</h2>
        </div>
        <span className="rounded-full bg-secondary px-3 py-1 text-xs font-medium text-muted-foreground">
          মোট: {query || status !== "ALL" ? filtered.length : totalCount} টি
        </span>
      </div>

      <div
        className={cn(
          "overflow-hidden rounded-2xl border bg-card transition-opacity",
          pending && "opacity-60"
        )}
      >
        {/* টেবিল হেডার */}
        <div
          className={cn(
            ROW_GRID,
            "bg-secondary/60 py-2.5 text-[11px] font-medium text-muted-foreground sm:text-xs"
          )}
        >
          <span>প্রোডাক্ট</span>
          <span className="hidden sm:block">ক্যাটাগরি</span>
          <span>দাম</span>
          <span>স্টক</span>
          <span className="hidden lg:block">স্ট্যাটাস</span>
          <span />
        </div>

        {filtered.length === 0 ? (
          <p className="border-t p-8 text-center text-sm text-muted-foreground">
            কোনো প্রোডাক্ট পাওয়া যায়নি
          </p>
        ) : (
          filtered.map((row) => (
            <div key={row.id} className={cn(ROW_GRID, "border-t")}>
              <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={row.image}
                  alt=""
                  className="size-10 shrink-0 rounded-lg border object-cover sm:size-11"
                />
                <div className="min-w-0">
                  <p className="line-clamp-2 text-[13px] leading-snug font-medium sm:line-clamp-1 sm:text-sm">
                    {row.title}
                  </p>
                  <span
                    className={cn(
                      "mt-1 inline-block max-w-full truncate rounded-full px-2 py-0.5 text-[10px] font-medium sm:hidden",
                      chipStyle(row.category)
                    )}
                  >
                    {row.category}
                  </span>
                </div>
              </div>

              <span className="hidden max-w-full truncate sm:block">
                <span
                  className={cn(
                    "inline-block max-w-full truncate rounded-full px-2 py-0.5 text-[11px] font-medium",
                    chipStyle(row.category)
                  )}
                >
                  {row.category}
                </span>
              </span>

              <span className="text-[13px] font-semibold sm:text-sm">{row.price}</span>

              <span
                className={cn(
                  "inline-flex h-6 min-w-8 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold sm:min-w-9 sm:text-xs",
                  stockStyle(row.stock)
                )}
              >
                {row.stock}
              </span>

              <span className="hidden lg:block">
                <span
                  className={cn(
                    "inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium",
                    row.status === "APPROVED" && "bg-[#dcfce7] text-[#166534]",
                    row.status === "PENDING" && "bg-[#fef3c7] text-[#92600a]",
                    row.status === "REJECTED" && "bg-[#fee2e2] text-[#b91c1c]",
                    row.status === "INACTIVE" && "bg-secondary text-muted-foreground"
                  )}
                >
                  {STATUS_LABELS[row.status]}
                </span>
              </span>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    aria-label="প্রোডাক্ট অ্যাকশন"
                    className="flex size-7 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted sm:size-8"
                  >
                    <MoreVertical className="size-4" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  <DropdownMenuLabel className="truncate">{row.title}</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link href={`/admin/products/${row.id}/edit`}>
                      <Pencil className="size-4" />
                      এডিট করুন
                    </Link>
                  </DropdownMenuItem>
                  {row.status !== "APPROVED" && (
                    <DropdownMenuItem onSelect={() => run(() => row.setStatus("APPROVED"))}>
                      <CheckCircle2 className="size-4" />
                      অনুমোদন দিন
                    </DropdownMenuItem>
                  )}
                  {row.status === "APPROVED" && (
                    <DropdownMenuItem onSelect={() => run(() => row.setStatus("INACTIVE"))}>
                      <EyeOff className="size-4" />
                      নিষ্ক্রিয় করুন
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    variant="destructive"
                    onSelect={() => {
                      if (
                        window.confirm(
                          "এই প্রোডাক্টটি ডিলিট করবেন? পুরোনো অর্ডারের রেকর্ড অক্ষত থাকবে, শুধু সাইট থেকে লুকিয়ে যাবে।"
                        )
                      ) {
                        run(row.remove);
                      }
                    }}
                  >
                    <Trash2 className="size-4" />
                    ডিলিট
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
