"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Search, Truck } from "lucide-react";
import { setProductFreeDelivery } from "@/lib/actions/marketing";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type ProductRow = { id: string; title: string; freeDelivery: boolean };

export function FreeDeliveryManager({ products }: { products: ProductRow[] }) {
  const t = useTranslations("SellerMarketing");
  const [items, setItems] = useState(products);
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const [pendingId, setPendingId] = useState<string | null>(null);

  useEffect(() => {
    setItems(products);
  }, [products]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((p) => p.title.toLowerCase().includes(q));
  }, [items, query]);

  function toggle(product: ProductRow) {
    const next = !product.freeDelivery;
    setError(null);
    setPendingId(product.id);
    setItems((prev) =>
      prev.map((p) => (p.id === product.id ? { ...p, freeDelivery: next } : p))
    );
    startTransition(async () => {
      try {
        const res = await setProductFreeDelivery(product.id, next);
        if (!res.ok) {
          setItems((prev) =>
            prev.map((p) => (p.id === product.id ? { ...p, freeDelivery: !next } : p))
          );
          setError(res.message ?? t("freeDeliveryError"));
        }
      } catch {
        setItems((prev) =>
          prev.map((p) => (p.id === product.id ? { ...p, freeDelivery: !next } : p))
        );
        setError(t("freeDeliveryError"));
      } finally {
        setPendingId(null);
      }
    });
  }

  return (
    <div className="space-y-3">
      <div className="relative max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("freeDeliverySearch")}
          aria-label={t("freeDeliverySearch")}
          className="pl-9"
        />
      </div>

      {error && (
        <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}

      {items.length === 0 ? (
        <p className="rounded-xl border bg-card p-6 text-center text-sm text-muted-foreground">
          {t("freeDeliveryEmpty")}
        </p>
      ) : (
        <div className="max-h-96 divide-y overflow-y-auto rounded-xl border bg-card">
          {filtered.length === 0 ? (
            <p className="p-6 text-center text-sm text-muted-foreground">
              {t("freeDeliveryNoMatch")}
            </p>
          ) : (
            filtered.map((product) => {
              const busy = pendingId === product.id;
              return (
                <div
                  key={product.id}
                  className="flex items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={cn(
                        "flex size-9 shrink-0 items-center justify-center rounded-lg",
                        product.freeDelivery
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted text-muted-foreground"
                      )}
                    >
                      <Truck className="size-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="line-clamp-1 text-sm font-medium">{product.title}</p>
                      {product.freeDelivery && (
                        <Badge variant="secondary" className="mt-1">
                          {t("freeDeliveryBadge")}
                        </Badge>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={product.freeDelivery}
                    aria-label={t("freeDeliveryToggle", { title: product.title })}
                    disabled={busy}
                    onClick={() => toggle(product)}
                    className={cn(
                      "relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-60",
                      product.freeDelivery ? "bg-primary" : "bg-muted-foreground/30"
                    )}
                  >
                    <span
                      className={cn(
                        "absolute top-0.5 size-5 rounded-full bg-white shadow transition-all",
                        product.freeDelivery ? "left-[22px]" : "left-0.5"
                      )}
                    />
                  </button>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
