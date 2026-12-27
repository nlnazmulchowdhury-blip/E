"use client";

import "bootstrap-icons/font/bootstrap-icons.min.css";

import { useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";

type Cat = {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
  _count?: { products: number };
  children?: Cat[];
};

type Product = {
  id: string;
  title: string;
  price: number;
  imageUrl?: string | null;
  [key: string]: unknown;
};

function iconFor(slug: string, name: string): string {
  const map: Record<string, string> = {
    electronics: "phone",
    fashion: "bag",
    "home-living": "house",
    "beauty-care": "droplet",
    groceries: "cart",
    "sports-outdoors": "trophy",
    automotive: "car-front",
    appliances: "fan",
    "toys-games": "controller",
    furniture: "lamp",
    "cell-phones": "phone",
    jewelry: "gem",
    shoes: "bag",
    tools: "wrench",
    "beauty-health": "heart-pulse",
  };
  if (map[slug]) return map[slug];
  const lower = name.toLowerCase();
  if (lower.includes("phone") || lower.includes("cell")) return "phone";
  if (lower.includes("cloth") || lower.includes("fashion")) return "bag";
  if (lower.includes("home") || lower.includes("living")) return "house";
  if (lower.includes("beauty") || lower.includes("health")) return "droplet";
  if (lower.includes("toy") || lower.includes("game")) return "controller";
  if (lower.includes("furniture")) return "lamp";
  if (lower.includes("auto")) return "car-front";
  if (lower.includes("appliance")) return "fan";
  if (lower.includes("jewel")) return "gem";
  if (lower.includes("shoe")) return "bag";
  if (lower.includes("tool")) return "wrench";
  if (lower.includes("electronic")) return "cpu";
  if (lower.includes("grocer") || lower.includes("food")) return "basket";
  if (lower.includes("sport")) return "trophy";
  return "tag";
}

export function CategoryBrowser({
  categories,
  products,
}: {
  categories: Cat[];
  products: Product[];
}) {
  const [selected, setSelected] = useState<string>(categories[0]?.slug ?? "all");
  const [panelOpen, setPanelOpen] = useState(false);
  const navRef = useRef<HTMLDivElement>(null);
  const panelTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const openTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // "All Categories"-এর ওপর হোভার করলেই প্যানেল সঙ্গে সঙ্গে খোলে।
  // অন্য ক্যাটাগরির ওপর ১ সেকেন্ড হোভার করলে খোলে —
  // মাউস শুধু এদিক-ওদিক গেলে খোলে না
  const scheduleOpenPanel = (slug: string) => {
    if (panelTimer.current) clearTimeout(panelTimer.current);
    if (openTimer.current) clearTimeout(openTimer.current);
    openTimer.current = setTimeout(() => {
      openTimer.current = null;
      setSelected(slug);
      setPanelOpen(true);
    }, 1000);
  };
  const cancelOpenPanel = () => {
    if (openTimer.current) {
      clearTimeout(openTimer.current);
      openTimer.current = null;
    }
  };
  const openPanel = () => {
    cancelOpenPanel();
    if (panelTimer.current) clearTimeout(panelTimer.current);
    setPanelOpen(true);
  };
  const closePanel = () => {
    cancelOpenPanel();
    if (panelTimer.current) clearTimeout(panelTimer.current);
    panelTimer.current = setTimeout(() => setPanelOpen(false), 200);
  };

  const rootCats = categories.filter((c) => !c.parentId);

  const selectedCat =
    selected === "all"
      ? { id: "all", name: "All Categories", slug: "all", parentId: null, children: rootCats }
      : rootCats.find((c) => c.slug === selected) ?? rootCats[0];

  const children = selectedCat?.children ?? [];

  const scrollNav = (dir: "left" | "right") => {
    const el = navRef.current;
    if (!el) return;
    el.scrollBy({ left: dir === "left" ? -200 : 200, behavior: "smooth" });
  };

  return (
    <section className="mx-auto max-w-7xl px-4 py-2">
      {/* Top horizontal category nav */}
      <div
        className="relative mb-1 flex items-center gap-2 overflow-visible px-2 py-1"
        onMouseLeave={closePanel}
      >
        <div
          ref={navRef}
          className="flex flex-1 items-center gap-2 overflow-x-auto scrollbar-hide"
          style={{ scrollbarWidth: "none" }}
        >
          {/* All Categories pill */}
          <button
            type="button"
            onClick={() => {
              setSelected("all");
              openPanel();
            }}
            onMouseEnter={() => {
              setSelected("all");
              openPanel();
            }}
            className="flex shrink-0 items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-muted"
          >
            <span className="text-base">☰</span>
            All Categories
          </button>

          {rootCats.map((c) => {
            const active = c.slug === selected;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelected(c.slug)}
                onMouseEnter={() => {
                  // প্যানেল আগে থেকেই খোলা থাকলে সঙ্গে সঙ্গে বদলাবে,
                  // বন্ধ থাকলে ১ সেকেন্ড দেরি করবে
                  if (panelOpen) {
                    openPanel();
                    setSelected(c.slug);
                  } else {
                    scheduleOpenPanel(c.slug);
                  }
                }}
                onMouseLeave={cancelOpenPanel}
                className={`flex shrink-0 items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
                  active
                    ? "text-foreground font-semibold"
                    : "text-foreground hover:bg-muted"
                }`}
              >
                {c.name}
              </button>
            );
          })}
        </div>
        {panelOpen && (
          <div
            className="absolute left-0 right-0 top-full z-30 mt-2 flex max-h-[70vh] items-start gap-4 overflow-y-auto rounded-xl border border-border bg-white p-3 shadow-xl"
          >
            {/* Left sidebar */}
            <aside className="hidden w-[18%] min-w-[180px] shrink-0 rounded-xl border bg-muted p-2 md:block">
              <div className="max-h-[640px] overflow-y-auto pr-1">
                {rootCats.map((c) => {
                  const active = c.slug === selected;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSelected(c.slug)}
                      className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors ${active ? "bg-white font-semibold text-foreground shadow-sm" : "text-foreground hover:bg-white/60"}`}
                    >
                      <i className={`bi bi-${iconFor(c.slug, c.name)} text-base`} />
                      <span className="truncate">{c.name}</span>
                    </button>
                  );
                })}
              </div>
            </aside>

            {/* Main content */}
            <div className="min-w-0 flex-1 space-y-4">
              <div>
                <h3 className="mb-2 text-lg font-bold text-foreground">Recommended</h3>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
                  {products.slice(0, 12).map((p) => (
                    <div key={p.id} className="min-w-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={(p as { images?: { url: string }[] }).images?.[0]?.url ?? "/placeholder.png"}
                        alt={p.title}
                        className="aspect-square w-full rounded-lg border bg-white object-cover"
                      />
                      <p className="mt-1 line-clamp-2 text-xs text-foreground">{p.title}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="mb-2 text-lg font-bold text-foreground">Shop By Brand</h3>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {children.length > 0
                    ? children.slice(0, 4).map((c) => (
                        <Link
                          key={c.id}
                          href={`/categories/${c.slug}`}
                          className="flex flex-col items-center justify-center rounded-lg border bg-white p-4 text-center transition-colors hover:border-primary"
                        >
                          <i className={`bi bi-${iconFor(c.slug, c.name)} text-2xl`} />
                          <span className="mt-1 text-sm font-medium">{c.name}</span>
                        </Link>
                      ))
                    : rootCats.slice(0, 4).map((c) => (
                        <Link
                          key={c.id}
                          href={`/categories/${c.slug}`}
                          className="flex flex-col items-center justify-center rounded-lg border bg-white p-4 text-center transition-colors hover:border-primary"
                        >
                          <i className={`bi bi-${iconFor(c.slug, c.name)} text-2xl`} />
                          <span className="mt-1 text-sm font-medium">{c.name}</span>
                        </Link>
                      ))}
                </div>
              </div>

              {children.length > 0 && (
                <div>
                  <h3 className="mb-2 text-lg font-bold text-foreground">{selectedCat?.name}</h3>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {children.map((c) => (
                      <Link
                        key={c.id}
                        href={`/categories/${c.slug}`}
                        className="flex items-center gap-2 rounded-lg border bg-white p-3 transition-colors hover:border-primary"
                      >
                        <i className={`bi bi-${iconFor(c.slug, c.name)} text-xl`} />
                        <span className="text-sm font-medium">{c.name}</span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <h3 className="mb-2 text-lg font-bold text-foreground">All Categories</h3>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-[repeat(auto-fit,minmax(150px,1fr))]">
                  {rootCats.map((c) => (
                    <Link
                      key={c.id}
                      href={`/categories/${c.slug}`}
                      className="flex items-center gap-2 rounded-lg border bg-white p-3 transition-colors hover:border-primary"
                    >
                      <i className={`bi bi-${iconFor(c.slug, c.name)} text-xl`} />
                      <span className="text-sm font-medium">{c.name}</span>
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => scrollNav("left")}
            className="flex size-8 items-center justify-center rounded-full border bg-white text-muted-foreground hover:bg-muted"
            aria-label="Scroll left"
          >
            <ChevronLeft className="size-4" />
          </button>
          <button
            type="button"
            onClick={() => scrollNav("right")}
            className="flex size-8 items-center justify-center rounded-full border bg-white text-muted-foreground hover:bg-muted"
            aria-label="Scroll right"
          >
            <ChevronRight className="size-4" />
          </button>
        </div>
      </div>

    </section>
  );
}
