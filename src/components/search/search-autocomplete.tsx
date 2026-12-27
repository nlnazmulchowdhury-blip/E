"use client";

import { useTranslations } from "next-intl";

import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FolderTree, Loader2, Search, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";

type SuggestProduct = {
  id: string;
  slug: string;
  title: string;
  price: number;
  imageUrl: string | null;
};
type SuggestCategory = { id: string; name: string; slug: string };
type SuggestQuery = { query: string; count: number };
type SuggestShop = {
  id: string;
  name: string;
  username: string | null;
  slug: string;
  logoUrl: string | null;
};
type Suggestions = {
  products: SuggestProduct[];
  categories: SuggestCategory[];
  queries: SuggestQuery[];
  shops: SuggestShop[];
};

const EMPTY: Suggestions = { products: [], categories: [], queries: [], shops: [] };

export function SearchAutocomplete({
  placeholder,
  ariaLabel,
  defaultValue,
  className,
}: {
  placeholder?: string;
  ariaLabel?: string;
  defaultValue?: string;
  className?: string;
}) {
  const t = useTranslations("Common");
  const router = useRouter();
  const rootRef = useRef<HTMLFormElement>(null);
  const listId = useId();

  const [value, setValue] = useState(defaultValue ?? "");
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<Suggestions>(EMPTY);
  const [active, setActive] = useState(-1);

  // অন্য পেজে সার্চ করলে URL-এর q বদলায় — ইনপুটও সেই অনুযায়ী আপডেট হয়
  useEffect(() => {
    setValue(defaultValue ?? "");
  }, [defaultValue]);

  // ১৫০ms debounce + abort: দ্রুত টাইপ করলে পুরোনো রিকোয়েস্ট বাতিল হয়
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/search/suggest?q=${encodeURIComponent(value)}&limit=5`,
          { signal: controller.signal }
        );
        if (res.ok) setData((await res.json()) as Suggestions);
      } catch {
        // abort বা নেটওয়ার্ক ব্যর্থতা — পুরোনো সাজেশনই থাক
      } finally {
        setLoading(false);
      }
    }, 150);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [value, open]);

  // বাইরে ক্লিক করলে ড্রপডাউন বন্ধ
  useEffect(() => {
    function onPointerDown(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, []);

  const productOffset = 0;
  const categoryOffset = data.products.length;
  const queryOffset = categoryOffset + data.categories.length;
  const shopOffset = queryOffset + data.queries.length;
  const options: string[] = [
    ...data.products.map((p) => `/products/${p.slug}`),
    ...data.categories.map((c) => `/categories/${c.slug}`),
    ...data.queries.map((q) => `/search?q=${encodeURIComponent(q.query)}`),
    ...data.shops.map((s) => (s.username ? `/@${s.username}` : `/shops/${s.slug}`)),
  ];

  function go(href: string) {
    setOpen(false);
    setActive(-1);
    router.push(href);
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      setOpen(false);
      setActive(-1);
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (!open) {
        setOpen(true);
        return;
      }
      if (options.length === 0) return;
      event.preventDefault();
      setActive((current) => {
        const next = event.key === "ArrowDown" ? current + 1 : current - 1;
        if (next < 0) return options.length - 1;
        if (next >= options.length) return 0;
        return next;
      });
    }
  }

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    if (active >= 0 && options[active]) {
      event.preventDefault();
      go(options[active]);
    }
  }

  const hasResults =
    data.products.length > 0 ||
    data.categories.length > 0 ||
    data.queries.length > 0 ||
    data.shops.length > 0;
  const showDropdown = open && (value.trim().length > 0 || hasResults);

  return (
    <form
      ref={rootRef}
      action="/search"
      role="search"
      onSubmit={onSubmit}
      className={cn("relative w-full", className)}
    >
      <div className="relative">
        <input
          type="search"
          name="q"
          value={value}
          onChange={(event) => {
            setValue(event.target.value);
            setActive(-1);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          placeholder={placeholder ?? t("searchPlaceholder")}
          aria-label={ariaLabel ?? t("search")}
          autoComplete="off"
          role="combobox"
          aria-expanded={showDropdown}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={
            active >= 0 ? `${listId}-option-${active}` : undefined
          }
          className="h-10 w-full rounded-lg border border-input bg-white pl-4 pr-12 text-sm outline-none focus:ring-2 focus:ring-ring"
        />
        <button
          type="submit"
          aria-label={ariaLabel}
          className="absolute right-0 top-0 flex h-10 w-12 cursor-pointer items-center justify-center rounded-r-lg bg-navy text-white transition-colors hover:bg-navy/90"
        >
          {loading ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Search className="size-5" />
          )}
        </button>
      </div>

      {showDropdown && (
        <div
          id={listId}
          role="listbox"
          aria-label="সার্চ সাজেশন"
          className="absolute inset-x-0 top-full z-50 mt-2 max-h-[70vh] overflow-y-auto rounded-xl border bg-popover text-popover-foreground shadow-xl"
        >
          {!hasResults && value.trim().length > 0 && (
            <div className="px-4 py-3 text-sm text-muted-foreground">
              কোনো সাজেশন পাওয়া যায়নি। Enter চেপে পুরো ফলাফল দেখুন।
            </div>
          )}

          {data.products.length > 0 && (
            <div className="py-1">
              <p className="px-4 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                প্রোডাক্ট
              </p>
              {data.products.map((product, index) => {
                const optionIndex = productOffset + index;
                return (
                  <button
                    key={product.id}
                    type="button"
                    id={`${listId}-option-${optionIndex}`}
                    role="option"
                    aria-selected={active === optionIndex}
                    onMouseEnter={() => setActive(optionIndex)}
                    onClick={() => go(`/products/${product.slug}`)}
                    className={cn(
                      "flex w-full cursor-pointer items-center gap-3 px-4 py-2 text-left transition-colors",
                      active === optionIndex ? "bg-muted" : "hover:bg-muted/60"
                    )}
                  >
                    <span className="size-9 shrink-0 overflow-hidden rounded-md border bg-muted">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={product.imageUrl ?? "/placeholder.svg"}
                        alt=""
                        className="size-full object-cover"
                        loading="lazy"
                      />
                    </span>
                    <span className="min-w-0 flex-1 truncate text-sm">
                      {product.title}
                    </span>
                    <span className="shrink-0 text-sm font-semibold text-warning-hover">
                      ৳{product.price.toLocaleString("en-US")}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {data.shops.length > 0 && (
            <div className="border-t py-1">
              <p className="px-4 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                শপ
              </p>
              {data.shops.map((shop, index) => {
                const optionIndex = shopOffset + index;
                return (
                  <button
                    key={shop.id}
                    type="button"
                    id={`${listId}-option-${optionIndex}`}
                    role="option"
                    aria-selected={active === optionIndex}
                    onMouseEnter={() => setActive(optionIndex)}
                    onClick={() => go(shop.username ? `/@${shop.username}` : `/shops/${shop.slug}`)}
                    className={cn(
                      "flex w-full cursor-pointer items-center gap-3 px-4 py-2 text-left transition-colors",
                      active === optionIndex ? "bg-muted" : "hover:bg-muted/60"
                    )}
                  >
                    <span className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full border bg-muted text-xs font-bold text-primary">
                      {shop.logoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={shop.logoUrl} alt="" className="size-full object-cover" />
                      ) : (
                        shop.name.charAt(0)
                      )}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-sm">{shop.name}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">@{shop.username}</span>
                  </button>
                );
              })}
            </div>
          )}

          {data.categories.length > 0 && (
            <div className="border-t py-1">
              <p className="px-4 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                ক্যাটাগরি
              </p>
              {data.categories.map((category, index) => {
                const optionIndex = categoryOffset + index;
                return (
                  <button
                    key={category.id}
                    type="button"
                    id={`${listId}-option-${optionIndex}`}
                    role="option"
                    aria-selected={active === optionIndex}
                    onMouseEnter={() => setActive(optionIndex)}
                    onClick={() => go(`/categories/${category.slug}`)}
                    className={cn(
                      "flex w-full cursor-pointer items-center gap-3 px-4 py-2 text-left transition-colors",
                      active === optionIndex ? "bg-muted" : "hover:bg-muted/60"
                    )}
                  >
                    <FolderTree className="size-4 shrink-0 text-muted-foreground" />
                    <span className="truncate text-sm">{category.name}</span>
                    <span className="ml-auto shrink-0 text-xs text-muted-foreground">
                      ক্যাটাগরি
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {data.queries.length > 0 && (
            <div className="border-t py-1">
              <p className="px-4 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                জনপ্রিয় সার্চ
              </p>
              {data.queries.map((popular, index) => {
                const optionIndex = queryOffset + index;
                return (
                  <button
                    key={popular.query}
                    type="button"
                    id={`${listId}-option-${optionIndex}`}
                    role="option"
                    aria-selected={active === optionIndex}
                    onMouseEnter={() => setActive(optionIndex)}
                    onClick={() =>
                      go(`/search?q=${encodeURIComponent(popular.query)}`)
                    }
                    className={cn(
                      "flex w-full cursor-pointer items-center gap-3 px-4 py-2 text-left transition-colors",
                      active === optionIndex ? "bg-muted" : "hover:bg-muted/60"
                    )}
                  >
                    <TrendingUp className="size-4 shrink-0 text-muted-foreground" />
                    <span className="truncate text-sm">{popular.query}</span>
                  </button>
                );
              })}
            </div>
          )}

          {value.trim().length > 0 && (
            <button
              type="button"
              onClick={() => go(`/search?q=${encodeURIComponent(value.trim())}`)}
              className="w-full border-t px-4 py-2.5 text-left text-sm font-medium text-primary hover:bg-muted/60"
            >
              “{value.trim()}” — সব ফলাফল দেখুন
            </button>
          )}
        </div>
      )}
    </form>
  );
}
