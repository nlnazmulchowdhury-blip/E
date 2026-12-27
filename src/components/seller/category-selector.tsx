"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronRight, Search, Sparkles, X } from "lucide-react";
import {
  buildCategoryTree,
  categoryPath,
  type CategoryNode,
} from "@/lib/category-tree";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export type SelectorCategory = CategoryNode & {
  imageUrl?: string | null;
};

const RECENT_KEY = "seller:recentCategories";
const RECENT_MAX = 5;

type Suggestion = {
  id: string;
  name: string;
  path: string;
  pathIds: string[];
};

/**
 * প্রোডাক্ট যোগের প্রথম ধাপ: শুধু চালু ক্যাটাগরির গাছ থেকে লিফ ক্যাটাগরি বাছাই।
 * দারাজের মতো কলামে কলামে (cascading) খোলা তালিকা:
 * - উপরে সার্চ, প্রতিটি কলামে ছোট ফিল্টার
 * - ক্লিক করলে পরের কলাম খোলে; লিফ ক্যাটাগরিতে ক্লিক করলে নির্বাচিত হয়
 * - নিচে নির্বাচিত পথ ও নিশ্চিত করার বাটন
 * - প্রোডাক্টের নাম থেকে সাজেশন (ক্লিক না করলে কিছুই নির্বাচিত হয় না)
 */
export function CategorySelector({
  categories,
  notice,
}: {
  categories: SelectorCategory[];
  notice?: string;
}) {
  const router = useRouter();
  const tree = useMemo(() => buildCategoryTree(categories), [categories]);

  const [query, setQuery] = useState("");
  // খোলা থাকা কলামগুলোর পথ: openPath[i] = i-তম কলামে ক্লিক করা প্যারেন্টের id
  const [openPath, setOpenPath] = useState<string[]>([]);
  const [colFilters, setColFilters] = useState<Record<number, string>>({});
  const [selected, setSelected] = useState<string | null>(null);
  // সম্প্রতি ব্যবহার করা ক্যাটাগরি (localStorage) — পিকারের উপরে ছোট চিপ
  const [recentIds, setRecentIds] = useState<string[]>([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(RECENT_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) setRecentIds(parsed.filter((x) => typeof x === "string"));
    } catch {
      /* ignore */
    }
  }, []);

  const recentCategories = useMemo(
    () =>
      recentIds
        .map((id) => categories.find((c) => c.id === id))
        .filter((c): c is SelectorCategory => Boolean(c)),
    [recentIds, categories]
  );

  function rememberCategory(id: string) {
    const next = [id, ...recentIds.filter((x) => x !== id)].slice(0, RECENT_MAX);
    setRecentIds(next);
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  }

  const [title, setTitle] = useState("");
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [suggestLoading, setSuggestLoading] = useState(false);
  const [suggestTouched, setSuggestTouched] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reqId = useRef(0);

  // প্রোডাক্টের নাম থেকে সাজেশন — ডিবাউন্স করে API থেকে
  useEffect(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    const clean = title.trim();
    if (clean.length < 2) {
      setSuggestions([]);
      setSuggestLoading(false);
      setSuggestTouched(false);
      return;
    }
    setSuggestLoading(true);
    const id = ++reqId.current;
    timerRef.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/categories/suggest?title=${encodeURIComponent(clean)}`);
        const data = await res.json();
        if (id !== reqId.current) return;
        setSuggestions(Array.isArray(data.suggestions) ? data.suggestions : []);
        setSuggestTouched(true);
      } catch {
        if (id === reqId.current) setSuggestions([]);
      } finally {
        if (id === reqId.current) setSuggestLoading(false);
      }
    }, 350);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [title]);

  const selectedPath = useMemo(
    () => (selected ? categoryPath(tree, selected) : []),
    [tree, selected]
  );

  function childrenOf(id: string | null) {
    return tree.childrenOf.get(id) ?? [];
  }

  function choose(id: string) {
    setSelected(id);
    const path = categoryPath(tree, id);
    // নির্বাচিত লিফের আগের সব প্যারেন্টের কলাম খুলে রাখি
    setOpenPath(path.slice(0, -1).map((p) => p.id));
  }

  function openColumn(level: number, id: string) {
    setOpenPath((prev) => [...prev.slice(0, level), id]);
    setColFilters((prev) => {
      const next: Record<number, string> = {};
      Object.entries(prev).forEach(([k, v]) => {
        if (Number(k) <= level) next[Number(k)] = v;
      });
      return next;
    });
  }

  function clearSelection() {
    setSelected(null);
    setOpenPath([]);
    setColFilters({});
    setQuery("");
  }

  const trimmed = query.trim().toLowerCase();
  const searchResults = useMemo(() => {
    if (!trimmed) return [];
    return categories
      .filter((c) => c.name.toLowerCase().includes(trimmed))
      .map((c) => ({
        node: c,
        path: categoryPath(tree, c.id),
        isLeaf: (tree.childrenOf.get(c.id) ?? []).length === 0,
      }));
  }, [trimmed, categories, tree]);

  const ids = new Set(categories.map((c) => c.id));
  const roots = categories.filter((c) => !c.parentId || !ids.has(c.parentId));

  // দেখানো কলামগুলোর তালিকা: [{ parentId: null, level: 0 }, { parentId: roots?... }]
  const columns: { parentId: string | null; level: number }[] = [{ parentId: null, level: 0 }];
  for (let i = 0; i < openPath.length; i++) {
    columns.push({ parentId: openPath[i], level: i + 1 });
  }
  // কোনো কলাম খালি হলে (সন্তান নেই) সেটা বাদ
  const visibleColumns = columns.filter((col) =>
    col.parentId === null ? roots.length > 0 : childrenOf(col.parentId).length > 0
  );

  function renderColumn(col: { parentId: string | null; level: number }) {
    const items = col.parentId === null ? roots : childrenOf(col.parentId);
    const filterText = (colFilters[col.level] ?? "").trim().toLowerCase();
    const filtered = filterText
      ? items.filter((c) => c.name.toLowerCase().includes(filterText))
      : items;
    const activeId = openPath[col.level] ?? null;

    return (
      <div
        key={`${col.level}-${col.parentId ?? "root"}`}
        className="flex w-52 shrink-0 flex-col border-r last:border-r-0 sm:w-56"
      >
        {items.length > 4 && (
          <div className="flex h-8 shrink-0 items-center gap-1.5 border-b px-2.5">
            <Search className="size-3.5 shrink-0 text-muted-foreground" strokeWidth={1.75} />
            <input
              value={colFilters[col.level] ?? ""}
              onChange={(e) =>
                setColFilters((prev) => ({ ...prev, [col.level]: e.target.value }))
              }
              placeholder="ফিল্টার..."
              aria-label="কলাম ফিল্টার"
              className="h-full w-full bg-transparent text-xs outline-none placeholder:text-muted-foreground"
            />
          </div>
        )}
        <ul className="h-72 flex-1 overflow-y-auto py-1">
          {filtered.length === 0 ? (
            <li className="px-3 py-6 text-center text-xs text-muted-foreground">কিছু নেই</li>
          ) : (
            filtered.map((c) => {
              const kids = childrenOf(c.id);
              const hasChildren = kids.length > 0;
              const isOpen = activeId === c.id;
              const isSelected = selected === c.id;
              const img = (c as SelectorCategory).imageUrl;
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => (hasChildren ? openColumn(col.level, c.id) : choose(c.id))}
                    aria-pressed={hasChildren ? undefined : isSelected}
                    aria-expanded={hasChildren ? isOpen : undefined}
                    className={cn(
                      "flex w-full items-center gap-2 px-3 py-2 text-left text-sm transition-colors",
                      isSelected
                        ? "bg-primary/10 font-medium text-primary"
                        : isOpen
                          ? "bg-muted font-medium text-foreground"
                          : "text-foreground hover:bg-muted/60"
                    )}
                  >
                    {img && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={img} alt="" className="size-5 shrink-0 rounded object-cover" />
                    )}
                    <span className="min-w-0 flex-1 truncate">{c.name}</span>
                    {hasChildren && (
                      <ChevronRight className="size-4 shrink-0 text-muted-foreground" strokeWidth={1.8} />
                    )}
                    {!hasChildren && isSelected && (
                      <span className="size-2 shrink-0 rounded-full bg-primary" aria-hidden />
                    )}
                  </button>
                </li>
              );
            })
          )}
        </ul>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl border bg-card p-4 sm:p-5">
        <div className="mb-2 flex items-center gap-2">
          <Sparkles className="size-5 text-primary" strokeWidth={1.75} />
          <h2 className="text-base font-semibold">প্রোডাক্টের নাম থেকে ক্যাটাগরি সাজেশন</h2>
        </div>
        <p className="mb-3 text-xs text-muted-foreground">
          প্রোডাক্টের নাম লিখুন — মিলে যাওয়া ক্যাটাগরি নিচে দেখাবে। সাজেশনে ক্লিক না করলে কিছুই নির্বাচিত হবে না।
        </p>
        <Input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="যেমন: Samsung Galaxy A55 5G মোবাইল"
          aria-label="প্রোডাক্টের নাম"
          maxLength={120}
        />
        {suggestLoading && (
          <p className="mt-2 text-xs text-muted-foreground">সাজেশন খোঁজা হচ্ছে...</p>
        )}
        {!suggestLoading && suggestTouched && suggestions.length > 0 && (
          <ul className="mt-3 space-y-1.5">
            {suggestions.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => choose(s.id)}
                  className={cn(
                    "flex w-full items-center justify-between gap-3 rounded-lg border px-3 py-2 text-left transition-colors",
                    selected === s.id
                      ? "border-primary bg-primary/10"
                      : "border-border hover:border-primary/40 hover:bg-muted/50"
                  )}
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">{s.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">{s.path}</span>
                  </span>
                  {selected === s.id ? (
                    <span className="shrink-0 text-xs font-medium text-primary">নির্বাচিত</span>
                  ) : (
                    <span className="shrink-0 text-xs text-primary">নির্বাচন করুন</span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}
        {!suggestLoading && suggestTouched && suggestions.length === 0 && title.trim().length >= 2 && (
          <p className="mt-2 text-xs text-muted-foreground">
            মিলে যাওয়া ক্যাটাগরি পাওয়া যায়নি — নিচের তালিকা থেকে বেছে নিন।
          </p>
        )}
      </div>

      {notice && (
        <p className="rounded-lg border border-warning/40 bg-warning-soft p-3 text-sm text-warning-hover">
          {notice}
        </p>
      )}

      <div className="rounded-xl border bg-card">
        <div className="border-b p-3 sm:p-4">
          <div className="flex h-10 items-center gap-2 rounded-lg border bg-background px-3">
            <Search className="size-4 shrink-0 text-muted-foreground" strokeWidth={1.75} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ক্যাটাগরি খুঁজুন..."
              aria-label="ক্যাটাগরি খুঁজুন"
              className="h-full w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="সার্চ মুছুন"
                className="flex size-6 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
              >
                <X className="size-4" strokeWidth={1.75} />
              </button>
            )}
          </div>
          {!trimmed && recentCategories.length > 0 && (
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-muted-foreground">সম্প্রতি ব্যবহৃত:</span>
              {recentCategories.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    const kids = childrenOf(c.id);
                    if (kids.length > 0) {
                      const path = categoryPath(tree, c.id);
                      setOpenPath(path.map((p) => p.id));
                    } else {
                      choose(c.id);
                    }
                  }}
                  className={cn(
                    "rounded-md px-2 py-0.5 text-xs transition-colors",
                    selected === c.id
                      ? "bg-primary/10 font-medium text-primary"
                      : "text-foreground hover:bg-muted"
                  )}
                >
                  {c.name}
                </button>
              ))}
            </div>
          )}
        </div>

        {trimmed ? (
          <div className="max-h-80 overflow-y-auto p-2">
            {searchResults.length === 0 ? (
              <p className="px-3 py-10 text-center text-sm text-muted-foreground">
                “{query.trim()}” নামে কোনো ক্যাটাগরি পাওয়া যায়নি
              </p>
            ) : (
              <ul className="space-y-0.5">
                {searchResults.map(({ node, path, isLeaf }) => (
                  <li key={node.id}>
                    <button
                      type="button"
                      onClick={() => {
                        if (!isLeaf) {
                          setOpenPath(path.map((p) => p.id));
                          setQuery("");
                          return;
                        }
                        choose(node.id);
                      }}
                      className={cn(
                        "flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left transition-colors",
                        selected === node.id ? "bg-primary/10" : "hover:bg-muted/60"
                      )}
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium">{node.name}</span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {path.map((p) => p.name).join(" › ")}
                          {!isLeaf && " — প্যারেন্ট (এতে ক্লিক করে ভেতরে দেখুন)"}
                        </span>
                      </span>
                      {selected === node.id && (
                        <span className="shrink-0 text-xs font-medium text-primary">নির্বাচিত</span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : visibleColumns.length === 0 ? (
          <p className="px-3 py-10 text-center text-sm text-muted-foreground">
            এখন কোনো চালু ক্যাটাগরি নেই
          </p>
        ) : (
          <div className="overflow-x-auto">
            <div className="flex min-w-max">
              {visibleColumns.map((col) => renderColumn(col))}
            </div>
          </div>
        )}

        {/* নিচের বার: নির্বাচিত পথ ও নিশ্চিত করার বাটন */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t px-3 py-3 sm:px-4">
          <div className="flex min-w-0 items-center gap-2 text-sm">
            <span className="shrink-0 text-muted-foreground">নির্বাচিত:</span>
            {selectedPath.length > 0 ? (
              <>
                <span className="min-w-0 truncate font-medium text-foreground">
                  {selectedPath.map((p) => p.name).join(" › ")}
                </span>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  aria-label="নির্বাচন মুছুন"
                  className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground"
                >
                  <X className="size-3" strokeWidth={2} />
                </button>
              </>
            ) : (
              <span className="text-muted-foreground">কিছু নির্বাচিত হয়নি</span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={clearSelection}>
              বাতিল
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={!selected}
              onClick={() => {
                if (!selected) return;
                if (selectedPath.length > 0 && childrenOf(selected).length === 0) {
                  rememberCategory(selected);
                }
                router.push(`/seller/products/new?categoryId=${selected}`);
              }}
            >
              নিশ্চিত করুন
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
