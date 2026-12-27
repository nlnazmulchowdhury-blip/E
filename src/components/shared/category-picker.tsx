"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { buildCategoryTree, categoryPath, type CategoryNode } from "@/lib/category-tree";

export type PickerCategory = CategoryNode & { _count?: { products?: number } };

/**
 * ধাপে ধাপে ক্যাটাগরি বাছাই — মোবাইল অ্যাপের "শ্রেণী" পিকার-এর মতো:
 *   ১) ট্যাপ করলে শিট খোলে (মোবাইলে নিচ থেকে, ডেস্কটপে ডান পাশ থেকে)।
 *   ২) উপরে সার্চ + "সব" ট্যাব, নিচে রুট ক্যাটাগরির তালিকা; কোনো ক্যাটাগরিতে ট্যাপ করলে
 *      ডান দিক থেকে নতুন প্যানেল সরে আসে — তার সাব-ক্যাটাগরি।
 *   ৩) সন্তানবিহীন (লিফ) ক্যাটাগরিতে ট্যাপ করলেই সেটি নির্বাচিত হয় ও শিট বন্ধ হয়।
 *      প্যানেলের নিজের ক্যাটাগরিও উপরের সারি থেকে নির্বাচন করা যায়।
 */
export function CategoryPicker({
  categories,
  value,
  onChange,
  placeholder,
  invalid,
  id,
}: {
  categories: PickerCategory[];
  value: string;
  onChange: (id: string) => void;
  placeholder: string;
  invalid?: boolean;
  id?: string;
}) {
  const t = useTranslations("CategoryPicker");
  const tree = useMemo(() => buildCategoryTree(categories), [categories]);

  const [open, setOpen] = useState(false);
  // প্যানেল স্ট্যাক: প্রতিটি আইটেম = কোন ক্যাটাগরির সন্তান তালিকা দেখছি (null = রুট)
  const [ancestors, setAncestors] = useState<(string | null)[]>([null]);
  const [query, setQuery] = useState("");
  // "সব" ট্যাব থেকে বাছাই করা রুট — তার সাব-ক্যাটাগরিগুলো রুট প্যানেলের উপরে ছোট করে দেখাই (ভিডিওর মতো)
  const [quickRoot, setQuickRoot] = useState<string | null>(null);
  const [dragX, setDragX] = useState(0);
  const searchRef = useRef<HTMLInputElement>(null);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const rootListRef = useRef<HTMLDivElement>(null);

  const selectedPath = useMemo(() => categoryPath(tree, value || null), [tree, value]);

  // শিট খোলার সময় আগের নির্বাচনের পথ ধরে প্যানেল স্ট্যাক সাজাই (এডিট পেজে সুবিধা)
  function openPicker() {
    const path = value ? categoryPath(tree, value) : [];
    setAncestors([null, ...path.map((n) => n.id)]);
    setQuery("");
    setQuickRoot(null);
    setDragX(0);
    setOpen(true);
  }

  function closePicker() {
    if (dragX) setDragX(0);
    setOpen(false);
  }

  // Escape: প্রথমে সার্চ মুছি, তারপর আগের প্যানেলে ফিরি, শেষে বন্ধ
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      e.preventDefault();
      if (query) setQuery("");
      else if (ancestors.length > 1) setAncestors((prev) => prev.slice(0, -1));
      else setOpen(false);
    }
    document.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, query, ancestors.length]);

  // খোলার পর ফোকাস তালিকায় (কীবোর্ড নেভিগেশনের জন্য)
  useEffect(() => {
    if (open) rootListRef.current?.focus();
  }, [open]);

  function popPane() {
    setAncestors((prev) => (prev.length > 1 ? prev.slice(0, -1) : prev));
    setDragX(0);
  }

  function pushPane(parentId: string) {
    setAncestors((prev) => [...prev, parentId]);
    setDragX(0);
  }

  function choose(idValue: string) {
    onChange(idValue);
    setQuery("");
    setQuickRoot(null);
    setOpen(false);
  }

  const currentParent = ancestors[ancestors.length - 1] ?? null;
  const isDeep = ancestors.length > 1;
  const currentTitle = isDeep ? tree.byId.get(currentParent as string)?.name ?? t("title") : t("title");

  const trimmed = query.trim();
  const searchResults = useMemo(() => {
    const q = trimmed.toLowerCase();
    if (!q) return [];
    return categories
      .filter((c) => c.name.toLowerCase().includes(q))
      .slice(0, 60)
      .map((c) => ({ node: c, path: categoryPath(tree, c.id) }));
  }, [trimmed, categories, tree]);

  // "সব" ট্যাবে রুট ক্যাটাগরি; বাছাই করলে রুট প্যানেলের উপরে সাব-ক্যাটাগরি ছোট করে দেখাই
  const quickChildren = quickRoot ? tree.childrenOf.get(quickRoot) ?? [] : [];
  // ড্রিল-ডাউনে ট্যাব বারে দেখানো রুট
  const drilledRootId = isDeep ? ancestors[1] : null;
  const drilledRoot = drilledRootId ? tree.byId.get(drilledRootId) : null;

  return (
    <>
      {/* ট্রিগার — ফর্মের অন্য ইনপুটের মতোই */}
      <button
        type="button"
        id={id}
        onClick={openPicker}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-invalid={invalid || undefined}
        aria-label={placeholder}
        className={cn(
          "flex h-11 w-full items-center justify-between gap-2 rounded-[0.5rem] border bg-card px-3 text-left text-sm transition-colors focus:outline-none focus:ring-2",
          invalid
            ? "border-destructive focus:border-destructive focus:ring-destructive/20"
            : "border-border focus:border-primary focus:ring-primary/20"
        )}
      >
        <span className={cn("truncate", selectedPath.length ? "text-foreground" : "text-muted-foreground")}>
          {selectedPath.length ? selectedPath.map((n) => n.name).join(" › ") : placeholder}
        </span>
        <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
      </button>

      {open && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-stretch sm:justify-end">
          {/* অন্ধকার পর্দা — ক্লিকে বন্ধ */}
          <div className="absolute inset-0 bg-black/50" onClick={closePicker} aria-hidden />

          {/* শিট: md+ এ ডান পাশ থেকে, মোবাইলে নিচ থেকে */}
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="category-picker-title"
            className="relative flex h-[86dvh] w-full flex-col overflow-hidden rounded-t-2xl bg-[#f4f6f8] shadow-2xl animate-in fade-in slide-in-from-bottom-4 duration-200 sm:rounded-none md:h-full md:w-[560px] md:slide-in-from-bottom-0 md:slide-in-from-right-8"
            onTouchStart={(e) => {
              touchStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
            }}
            onTouchMove={(e) => {
              if (!touchStart.current || !isDeep) return;
              const dx = e.touches[0].clientX - touchStart.current.x;
              const dy = Math.abs(e.touches[0].clientY - touchStart.current.y);
              if (dx > 0 && dx > dy) setDragX(Math.min(dx, 100));
            }}
            onTouchEnd={() => {
              if (dragX > 70) popPane();
              else setDragX(0);
              touchStart.current = null;
            }}
          >
            {/* মোবাইলের হাতল */}
            <div className="flex justify-center pt-2 sm:hidden">
              <span className="h-1 w-10 rounded-full bg-black/15" />
            </div>

            {/* হেডার */}
            <div className="flex items-center gap-1 px-1.5 py-1.5 sm:px-3">
              {isDeep ? (
                <button
                  type="button"
                  onClick={popPane}
                  aria-label={t("back")}
                  className="flex size-11 items-center justify-center rounded-full text-foreground transition hover:bg-black/5"
                >
                  <ChevronLeft className="size-6" strokeWidth={1.75} />
                </button>
              ) : (
                <span className="size-11" aria-hidden />
              )}
              <h2
                id="category-picker-title"
                className="flex-1 truncate text-center text-base font-semibold text-foreground"
              >
                {trimmed ? t("searchTitle") : currentTitle}
              </h2>
              <button
                type="button"
                onClick={closePicker}
                aria-label={t("close")}
                className="flex size-11 items-center justify-center rounded-full text-foreground transition hover:bg-black/5"
              >
                <X className="size-5" strokeWidth={1.75} />
              </button>
            </div>

            {/* সার্চ */}
            <div className="px-3 pb-2 sm:px-4">
              <div className="flex h-11 items-center gap-2 rounded-xl bg-white px-3 shadow-sm ring-1 ring-black/5 focus-within:ring-2 focus-within:ring-primary/30">
                {!trimmed && <Search className="size-5 shrink-0 text-muted-foreground" aria-hidden />}
                <input
                  ref={searchRef}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t("searchPlaceholder")}
                  aria-label={t("searchPlaceholder")}
                  className="h-full w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground/80"
                />
                {trimmed && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery("");
                      searchRef.current?.focus();
                    }}
                    aria-label={t("clearSearch")}
                    className="flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-black/5"
                  >
                    <X className="size-4" />
                  </button>
                )}
              </div>
            </div>

            {/* ট্যাব: সব + ড্রিল-ডাউন করা রুট (অথবা "সব" থেকে বাছাই করা রুট) */}
            {!trimmed && (
              <div className="flex gap-1 overflow-x-auto px-3 pb-0 sm:px-4" role="tablist">
                <TabButton
                  active={!drilledRoot && !quickRoot}
                  onClick={() => {
                    if (isDeep) {
                      setAncestors([null]);
                      setDragX(0);
                    }
                    setQuickRoot(null);
                  }}
                >
                  {t("allTab")}
                </TabButton>
                {!isDeep && quickRoot && (
                  <TabButton
                    active
                    onClick={() => {
                      setAncestors([null, quickRoot]);
                      setDragX(0);
                    }}
                  >
                    {tree.byId.get(quickRoot)?.name}
                  </TabButton>
                )}
                {drilledRoot && (
                  <TabButton
                    active
                    onClick={() => {
                      setAncestors([null, drilledRoot.id]);
                      setDragX(0);
                    }}
                  >
                    {drilledRoot.name}
                  </TabButton>
                )}
              </div>
            )}

            {/* কনটেন্ট */}
            <div className="relative mt-1 min-h-0 flex-1 overflow-hidden">
              {trimmed ? (
                <div className="h-full overflow-y-auto bg-white">
                  {searchResults.length === 0 ? (
                    <p className="px-4 py-12 text-center text-sm text-muted-foreground">
                      {t("noResults", { query: trimmed })}
                    </p>
                  ) : (
                    <ul>
                      {searchResults.map(({ node, path }) => (
                        <li key={node.id}>
                          <button
                            type="button"
                            onClick={() => choose(node.id)}
                            className="flex w-full items-center justify-between gap-3 border-b border-border/60 px-4 py-3.5 text-left transition hover:bg-muted/50"
                          >
                            <span className="min-w-0">
                              <span className="block truncate text-sm text-foreground">{node.name}</span>
                              {path.length > 1 && (
                                <span className="block truncate text-xs text-muted-foreground">
                                  {path.slice(0, -1).map((p) => p.name).join(" › ")}
                                </span>
                              )}
                            </span>
                            {value === node.id && (
                              <span className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
                                {t("selected")}
                              </span>
                            )}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ) : (
                // প্যানেল স্ট্যাক: প্রতিটি প্যানেল ১০০% চওড়া; কনটেইনার translateX দিয়ে ডান থেকে সরে আসে
                <div
                  className="flex h-full items-start transition-transform duration-200 ease-out motion-reduce:transition-none"
                  style={{ transform: `translateX(-${(ancestors.length - 1) * 100}%)` }}
                >
                  {ancestors.map((parentId, depth) => {
                    const list = tree.childrenOf.get(parentId) ?? [];
                    const isRootPane = depth === 0;
                    const paneParent = parentId ? tree.byId.get(parentId) : null;
                    const isLast = depth === ancestors.length - 1;

                    return (
                      <div
                        key={depth}
                        aria-hidden={!isLast}
                        inert={!isLast}
                        className="h-full w-full shrink-0 overflow-y-auto px-3 pb-8 sm:px-4"
                        ref={isRootPane ? rootListRef : undefined}
                        tabIndex={isRootPane ? -1 : undefined}
                      >
                        <p className="pb-2 pt-1 text-xs text-muted-foreground">
                          {isRootPane ? t("pickHint") : t("pickSubHint")}
                        </p>

                        {/* রুট প্যানেলে "সব" থেকে বাছাই করা রুটের সাব-ক্যাটাগরি উপরের কার্ডে */}
                        {isRootPane && quickRoot && quickChildren.length > 0 && (
                          <div className="mb-3 overflow-hidden rounded-xl bg-white shadow-sm">
                            {quickChildren.map((child) => {
                              const hasKids = (tree.childrenOf.get(child.id) ?? []).length > 0;
                              return (
                                <PickerRow
                                  key={child.id}
                                  label={child.name}
                                  hasChildren={hasKids}
                                  selected={value === child.id}
                                  onClick={() => {
                                    if (hasKids) pushPane(child.id);
                                    else choose(child.id);
                                  }}
                                />
                              );
                            })}
                          </div>
                        )}

                        {/* নন-রুট প্যানেলে: এই ক্যাটাগরিই বাছাই করার সারি */}
                        {!isRootPane && paneParent && (
                          <button
                            type="button"
                            onClick={() => choose(paneParent.id)}
                            className={cn(
                              "mb-3 flex w-full items-center justify-between gap-2 rounded-xl bg-white px-4 py-3 text-left text-sm font-medium shadow-sm transition hover:bg-primary/5",
                              value === paneParent.id ? "text-primary" : "text-foreground"
                            )}
                          >
                            <span className="truncate">{t("selectThis", { name: paneParent.name })}</span>
                            {value === paneParent.id && (
                              <span className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-[11px]">
                                {t("selected")}
                              </span>
                            )}
                          </button>
                        )}

                        {list.length > 0 && (
                          <div className="overflow-hidden rounded-xl bg-white shadow-sm">
                            {list.map((child) => {
                              const hasKids = (tree.childrenOf.get(child.id) ?? []).length > 0;
                              return (
                                <PickerRow
                                  key={child.id}
                                  label={child.name}
                                  hasChildren={hasKids}
                                  selected={value === child.id}
                                  onClick={() => {
                                    if (hasKids) pushPane(child.id);
                                    else choose(child.id);
                                  }}
                                />
                              );
                            })}
                          </div>
                        )}

                        {list.length === 0 && (
                          <p className="px-4 py-10 text-center text-sm text-muted-foreground">
                            {t("empty")}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* নিচে বর্তমান নির্বাচন (ডেস্কটপে সহায়ক) */}
            {selectedPath.length > 0 && !trimmed && (
              <div className="hidden border-t bg-white/85 px-4 py-2 text-xs text-muted-foreground md:block">
                {t("current")}:{" "}
                <span className="text-foreground">{selectedPath.map((n) => n.name).join(" › ")}</span>
              </div>
            )}
          </div>
        </div>
      )}

    </>
  );
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active || false}
      onClick={onClick}
      className={cn(
        "relative shrink-0 px-3 pb-2.5 pt-1 text-sm transition",
        active
          ? "font-semibold text-primary after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:rounded-full after:bg-primary"
          : "text-muted-foreground hover:text-foreground"
      )}
    >
      {children}
    </button>
  );
}

function PickerRow({
  label,
  hasChildren,
  selected,
  onClick,
}: {
  label: string;
  hasChildren: boolean;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center justify-between gap-3 border-b border-border/60 px-4 py-3.5 text-left transition last:border-b-0 hover:bg-muted/40 active:bg-muted/60"
    >
      <span className={cn("truncate text-sm", selected ? "font-semibold text-primary" : "text-foreground")}>
        {label}
      </span>
      {hasChildren ? (
        <ChevronRight className="size-4 shrink-0 text-muted-foreground/70" strokeWidth={1.75} />
      ) : (
        <span className="size-4 shrink-0" aria-hidden />
      )}
    </button>
  );
}
