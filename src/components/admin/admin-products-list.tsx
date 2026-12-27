"use client";

import { useMemo, useState, useTransition, useRef, useEffect } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ChevronDown,
  EyeOff,
  Filter,
  MoreHorizontal,
  PackageSearch,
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
import { Button } from "@/components/ui/button";
import {
  getAdminProductsPage,
  setProductStatus,
  deleteProduct,
} from "@/lib/actions/admin";

export type ProductStatus = "APPROVED" | "PENDING" | "REJECTED" | "INACTIVE";

export type AdminProductRow = {
  id: string;
  title: string;
  image: string;
  category: string;
  price: string;
  stock: number;
  status: ProductStatus;
};

const STATUS_LABELS: Record<ProductStatus, string> = {
  PENDING: "অনুমোদন অপেক্ষায়",
  APPROVED: "অনুমোদিত",
  REJECTED: "বাতিল",
  INACTIVE: "নিষ্ক্রিয়",
};

const STATUS_DOT: Record<ProductStatus, string> = {
  APPROVED: "bg-success",
  PENDING: "bg-warning",
  REJECTED: "bg-danger",
  INACTIVE: "bg-secondary-soft",
};

const STATUS_TEXT: Record<ProductStatus, string> = {
  APPROVED: "text-success-hover",
  PENDING: "text-warning-hover",
  REJECTED: "text-danger-hover",
  INACTIVE: "text-muted-foreground",
};

const STATUS_ORDER: ProductStatus[] = ["APPROVED", "PENDING", "REJECTED", "INACTIVE"];

// ফোনে ক্যাটাগরি, দাম ও স্টক নামের নিচে/পাশে দেখানো হয়;
// sm থেকে আসল টেবিল কলাম — সব সারিতে একই ফিক্সড প্রস্থ, তাই হেডার ও সারি মেলে
const ROW =
  "flex items-center gap-3 border-b px-3 py-2.5 transition-colors last:border-b-0 hover:bg-muted/40 sm:px-4";
const CELL_CATEGORY = "hidden w-28 shrink-0 truncate text-xs text-muted-foreground sm:block";
const CELL_PRICE =
  "hidden w-20 shrink-0 text-right text-sm font-semibold tabular-nums sm:block";
const CELL_STOCK =
  "hidden w-14 shrink-0 text-center text-sm font-medium tabular-nums sm:block";
const CELL_STATUS = "hidden w-24 shrink-0 sm:block";
const CELL_MENU = "w-8 shrink-0";

function stockColor(stock: number) {
  if (stock <= 0) return "text-danger";
  if (stock < 10) return "text-warning-hover";
  return "text-foreground";
}

const PAGE_SIZE = 20;

export function AdminProductsList({
  rows: initialRows,
  hasMore: initialHasMore = false,
}: {
  rows: AdminProductRow[];
  hasMore?: boolean;
}) {
  const [items, setItems] = useState<AdminProductRow[]>(initialRows);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [loadingMore, setLoadingMore] = useState(false);
  const loadingRef = useRef(false);
  const pageRef = useRef(1);
  const sentinelRef = useRef<HTMLDivElement>(null);

  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<ProductStatus | "ALL">("ALL");
  const [filterOpen, setFilterOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((row) => {
      if (status !== "ALL" && row.status !== status) return false;
      if (!q) return true;
      return (
        row.title.toLowerCase().includes(q) || row.category.toLowerCase().includes(q)
      );
    });
  }, [items, query, status]);

  const isFiltered = query.trim() !== "" || status !== "ALL";

  const run = (fn: () => Promise<void>) => {
    startTransition(async () => {
      await fn();
    });
  };

  const loadMore = async () => {
    if (loadingRef.current || !hasMore) return;
    loadingRef.current = true;
    setLoadingMore(true);
    try {
      const nextPage = pageRef.current + 1;
      const res = await getAdminProductsPage(nextPage, PAGE_SIZE);
      setItems((prev) => {
        const ids = new Set(prev.map((r) => r.id));
        const next = (res.rows as AdminProductRow[]).filter((r) => !ids.has(r.id));
        return [...prev, ...next];
      });
      pageRef.current = nextPage;
      setHasMore(res.hasMore);
    } finally {
      loadingRef.current = false;
      setLoadingMore(false);
    }
  };

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) void loadMore();
      },
      { rootMargin: "200px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasMore, loadingMore]);

  return (
    <div>
      {/* সার্চ + স্ট্যাটাস ফিল্টার */}
      <div className="mb-4 flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="প্রোডাক্ট বা ক্যাটাগরি খুঁজুন"
            aria-label="প্রোডাক্ট খুঁজুন"
            className="h-10 w-full rounded-lg border border-input bg-background pr-9 pl-9 text-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/25"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="সার্চ মুছুন"
              className="absolute top-1/2 right-2 flex size-6 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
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
            aria-label="স্ট্যাটাস ফিল্টার"
            className={cn(
              "flex h-10 items-center gap-2 rounded-lg border px-3 text-sm font-medium transition-colors",
              status === "ALL"
                ? "border-input bg-background hover:bg-muted"
                : "border-foreground/25 bg-muted text-foreground"
            )}
          >
            <Filter className="size-4 text-muted-foreground sm:hidden" />
            <span className="hidden sm:inline">
              {status === "ALL" ? "সব স্ট্যাটাস" : STATUS_LABELS[status]}
            </span>
            <ChevronDown
              className={cn(
                "size-4 text-muted-foreground transition-transform",
                filterOpen && "rotate-180"
              )}
            />
            {status !== "ALL" && (
              <span className="absolute -top-1 -right-1 size-2 rounded-full bg-primary" />
            )}
          </button>

          {filterOpen && (
            <>
              <div
                aria-hidden
                onClick={() => setFilterOpen(false)}
                className="fixed inset-0 z-10"
              />
              <div className="absolute right-0 z-20 mt-1.5 w-56 overflow-hidden rounded-lg border bg-popover p-1 shadow-md">
                <p className="px-2.5 py-1.5 text-[11px] font-medium tracking-wide text-muted-foreground">
                  স্ট্যাটাস অনুযায়ী ফিল্টার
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
                      "flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-sm transition-colors hover:bg-muted",
                      status === value ? "font-semibold" : "text-foreground"
                    )}
                  >
                    <span className="flex items-center gap-2">
                      {value !== "ALL" && (
                        <span
                          className={cn("size-1.5 rounded-full", STATUS_DOT[value])}
                        />
                      )}
                      {value === "ALL" ? "সব প্রোডাক্ট" : STATUS_LABELS[value]}
                    </span>
                    {status === value && <CheckCircle2 className="size-4 text-primary" />}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      <div
        className={cn(
          "overflow-hidden rounded-xl border bg-card transition-opacity",
          pending && "pointer-events-none opacity-60"
        )}
      >
        {/* টেবিল হেডার */}
        <div className="flex items-center gap-3 border-b bg-muted/50 px-3 py-2 text-[11px] font-medium text-muted-foreground sm:px-4">
          <span className="min-w-0 flex-1 pl-[52px]">প্রোডাক্ট</span>
          <span className={CELL_CATEGORY}>ক্যাটাগরি</span>
          <span className={cn(CELL_PRICE, "font-medium")}>দাম</span>
          <span className={cn(CELL_STOCK, "font-medium")}>স্টক</span>
          <span className={CELL_STATUS}>স্ট্যাটাস</span>
          <span className={CELL_MENU} />
        </div>

        {filtered.length === 0 ? (
          <div className="flex flex-col items-center gap-1.5 px-4 py-12 text-center">
            <PackageSearch className="size-8 text-muted-foreground/40" />
            <p className="text-sm font-medium">কোনো প্রোডাক্ট পাওয়া যায়নি</p>
            <p className="text-xs text-muted-foreground">
              সার্চ বা স্ট্যাটাস ফিল্টার পরিবর্তন করে আবার চেষ্টা করুন
            </p>
            {isFiltered && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-2"
                onClick={() => {
                  setQuery("");
                  setStatus("ALL");
                }}
              >
                ফিল্টার রিসেট
              </Button>
            )}
          </div>
        ) : (
          filtered.map((row) => (
            <div key={row.id} className={ROW}>
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={row.image}
                  alt=""
                  className="size-10 shrink-0 rounded-md border bg-muted object-cover"
                />
                <div className="min-w-0">
                  <p className="line-clamp-2 text-[13px] leading-snug font-medium sm:line-clamp-1 sm:text-sm">
                    {row.title}
                  </p>
                  <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted-foreground sm:hidden">
                    <span
                      title={STATUS_LABELS[row.status]}
                      className={cn(
                        "size-1.5 shrink-0 rounded-full",
                        STATUS_DOT[row.status]
                      )}
                    />
                    <span className="shrink-0 font-semibold text-foreground tabular-nums">
                      {row.price}
                    </span>
                    <span className="shrink-0 text-muted-foreground/60">·</span>
                    <span className="min-w-0 truncate">{row.category}</span>
                    <span className="shrink-0 text-muted-foreground/60">·</span>
                    <span className="shrink-0 tabular-nums">স্টক</span>
                    <span
                      className={cn(
                        "shrink-0 font-medium tabular-nums",
                        stockColor(row.stock)
                      )}
                    >
                      {row.stock}
                    </span>
                  </p>
                </div>
              </div>

              <span className={CELL_CATEGORY}>{row.category}</span>
              <span className={CELL_PRICE}>{row.price}</span>
              <span className={cn(CELL_STOCK, stockColor(row.stock))}>{row.stock}</span>

              <span className={CELL_STATUS}>
                <span
                  className={cn(
                    "flex items-center gap-1.5 text-[11px] font-medium",
                    STATUS_TEXT[row.status]
                  )}
                >
                  <span
                    className={cn("size-1.5 rounded-full", STATUS_DOT[row.status])}
                  />
                  {STATUS_LABELS[row.status]}
                </span>
              </span>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    aria-label="প্রোডাক্ট অ্যাকশন"
                    className="flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground data-[state=open]:bg-muted"
                  >
                    <MoreHorizontal className="size-4" />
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
                    <DropdownMenuItem
                      onSelect={() =>
                        run(async () => {
                          await setProductStatus(row.id, "APPROVED");
                          setItems((prev) =>
                            prev.map((r) =>
                              r.id === row.id ? { ...r, status: "APPROVED" } : r
                            )
                          );
                        })
                      }
                    >
                      <CheckCircle2 className="size-4" />
                      অনুমোদন দিন
                    </DropdownMenuItem>
                  )}
                  {row.status === "APPROVED" && (
                    <DropdownMenuItem
                      onSelect={() =>
                        run(async () => {
                          await setProductStatus(row.id, "INACTIVE");
                          setItems((prev) =>
                            prev.map((r) =>
                              r.id === row.id ? { ...r, status: "INACTIVE" } : r
                            )
                          );
                        })
                      }
                    >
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
                        run(async () => {
                          await deleteProduct(row.id);
                          setItems((prev) => prev.filter((r) => r.id !== row.id));
                        });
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
        {hasMore && (
          <div
            ref={sentinelRef}
            className="flex items-center justify-center py-4 text-xs text-muted-foreground"
          >
            {loadingMore ? "লোড হচ্ছে..." : "আরও লোড হবে"}
          </div>
        )}
      </div>
    </div>
  );
}
