"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import {
  CheckIcon,
  ChevronDownIcon,
  PackageIcon,
  SearchIcon,
  XIcon,
} from "lucide-react";
import { cn } from "cn";

export type ProductLinkOption = { id: string; title: string; slug: string };

const NONE_ID = "__none__";

export function ProductLinkPicker({
  products,
  value,
  onChange,
  placeholder = "প্রোডাক্ট লিংক (ঐচ্ছিক)",
  className,
}: {
  products: ProductLinkOption[];
  /** নির্বাচিত প্রোডাক্টের id, কিছু না হলে "" */
  value: string;
  onChange: (productId: string) => void;
  placeholder?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const selected = products.find((p) => p.id === value) ?? null;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) => p.title.toLowerCase().includes(q));
  }, [products, query]);

  // তালিকায় প্রথমে "লিংক ছাড়াই" অপশন, তারপর প্রোডাক্ট
  const options = useMemo(() => [NONE_ID, ...filtered.map((p) => p.id)], [filtered]);

  // খোলা হলে সার্চ ফাঁকা + ফোকাস
  useEffect(() => {
    if (!open) return;
    setQuery("");
    const frame = requestAnimationFrame(() => searchRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [open]);

  // খোলার সময় নির্বাচিত প্রোডাক্টে কার্সর
  useEffect(() => {
    if (!open) return;
    const index = options.indexOf(value || NONE_ID);
    setActiveIndex(index >= 0 ? index : 0);
  }, [open, options, value]);

  // বাইরে ক্লিক বা Esc → বন্ধ
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [open]);

  function pick(id: string) {
    onChange(id === NONE_ID ? "" : id);
    setOpen(false);
  }

  function handleKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => Math.min(i + 1, options.length - 1));
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, 0));
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      const id = options[activeIndex];
      if (id) pick(id);
    }
  }

  return (
    <div ref={rootRef} className={cn("relative", className)}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={cn(
          "flex h-9 w-full items-center gap-2 rounded-lg border border-input bg-transparent px-3 text-sm transition-colors outline-none",
          "hover:border-ring/60 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
          open && "border-ring ring-3 ring-ring/50",
          selected ? "text-foreground" : "text-muted-foreground"
        )}
      >
        <PackageIcon className="size-4 shrink-0 text-muted-foreground" />
        <span className="truncate text-left">{selected ? selected.title : placeholder}</span>
        <ChevronDownIcon
          className={cn(
            "ml-auto size-4 shrink-0 text-muted-foreground transition-transform duration-200",
            open && "rotate-180"
          )}
        />
      </button>

      {open && (
        <div
          onKeyDown={handleKeyDown}
          className="absolute top-[calc(100%+6px)] left-0 z-50 w-full min-w-[16rem] origin-top overflow-hidden rounded-xl border bg-popover text-popover-foreground shadow-lg ring-1 ring-foreground/5 animate-in fade-in-0 zoom-in-95 slide-in-from-top-1 duration-150 sm:min-w-[19rem]"
        >
          <div className="border-b p-2">
            <div className="relative">
              <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                ref={searchRef}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActiveIndex(0);
                }}
                placeholder="প্রোডাক্ট খুঁজুন..."
                aria-label="প্রোডাক্ট খুঁজুন"
                className="h-8 w-full rounded-md border border-input bg-transparent pr-2 pl-8 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30"
              />
            </div>
          </div>

          <div role="listbox" aria-label="প্রোডাক্ট" className="max-h-64 overflow-y-auto p-1.5">
            <button
              type="button"
              role="option"
              aria-selected={!value}
              onMouseEnter={() => setActiveIndex(0)}
              onClick={() => pick(NONE_ID)}
              className={cn(
                "flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-sm transition-colors",
                activeIndex === 0 ? "bg-accent text-accent-foreground" : "hover:bg-accent/60"
              )}
            >
              <XIcon className="size-4 shrink-0 text-muted-foreground" />
              <span className="min-w-0 flex-1 truncate">প্রোডাক্ট লিংক ছাড়াই</span>
              {!value && <CheckIcon className="size-4 shrink-0 text-primary" />}
            </button>

            <div className="my-1 h-px bg-border" />

            {filtered.length === 0 ? (
              <p className="px-2 py-6 text-center text-xs text-muted-foreground">
                এই নামে কোনো প্রোডাক্ট পাওয়া যায়নি
              </p>
            ) : (
              filtered.map((product, index) => {
                const isSelected = product.id === value;
                const isActive = activeIndex === index + 1;
                return (
                  <button
                    key={product.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => setActiveIndex(index + 1)}
                    onClick={() => pick(product.id)}
                    className={cn(
                      "flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-sm transition-colors",
                      isActive ? "bg-accent text-accent-foreground" : "hover:bg-accent/60",
                      isSelected && "font-medium"
                    )}
                  >
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-muted text-[11px] font-semibold text-muted-foreground">
                      {index + 1}
                    </span>
                    <span className="min-w-0 flex-1 truncate">{product.title}</span>
                    {isSelected && <CheckIcon className="size-4 shrink-0 text-primary" />}
                  </button>
                );
              })
            )}
          </div>

          <div className="flex items-center justify-between gap-2 border-t bg-muted/30 px-3 py-1.5 text-[11px] text-muted-foreground">
            <span>
              {filtered.length} টি প্রোডাক্ট
              {query.trim() && " (ফিল্টার করা)"}
            </span>
            <span className="hidden sm:inline">↑ ↓ বাছাই · Enter নিশ্চিত</span>
          </div>
        </div>
      )}
    </div>
  );
}
