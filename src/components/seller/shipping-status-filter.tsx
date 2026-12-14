"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";

type Option = { key: string; label: string; count: number };

type Props = {
  options: Option[];
  activeKey: string;
  from?: string;
  to?: string;
  orderId?: string;
  q?: string;
};

export function ShippingStatusFilter({ options, activeKey, from, to, orderId, q }: Props) {
  const t = useTranslations("SellerFilter");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const selected = options.find((o) => o.key === activeKey) ?? options[0];

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handleClick);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("keydown", handleKey);
    };
  }, []);

  function choose(key: string) {
    setOpen(false);
    const params = new URLSearchParams();
    if (key !== "all") params.set("status", key);
    if (orderId) params.set("orderId", orderId);
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    if (q) params.set("q", q);
    const qs = params.toString();
    router.push(qs ? `/seller/shipping?${qs}` : "/seller/shipping");
  }

  return (
    <div ref={ref} className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
      <span className="text-sm text-muted-foreground">{t("status")}</span>
      <div className="relative w-full sm:w-auto">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-haspopup="listbox"
          aria-expanded={open}
          className="inline-flex w-full min-w-0 items-center justify-between gap-2 rounded-lg border border-border bg-background px-3 py-2 text-sm shadow-sm transition-colors hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 sm:min-w-[200px] sm:w-auto"
        >
          <span className="truncate">{selected.label} ({selected.count})</span>
          <span className={`text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`}>▾</span>
        </button>

        {open && (
          <div className="absolute left-0 right-0 top-full z-50 mt-2 w-full min-w-0 rounded-lg border border-border bg-background p-1 shadow-md sm:left-0 sm:right-auto sm:min-w-[220px] sm:w-auto">
            <ul role="listbox" className="space-y-0.5">
              {options.map((option) => {
                const isActive = option.key === activeKey;
                return (
                  <li key={option.key}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={isActive}
                      onClick={() => choose(option.key)}
                      className={`w-full rounded-md px-3 py-2 text-left text-sm transition-colors ${
                        isActive
                          ? "bg-primary text-primary-foreground"
                          : "text-foreground hover:bg-muted"
                      }`}
                    >
                      {option.label} ({option.count})
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
