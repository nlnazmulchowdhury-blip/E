"use client";

import { useState } from "react";
import { ChevronDown, History } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * শিপিং পেজের উপরে "ডেলিভারি হিস্ট্রি" অপশন — ক্লিক করলে ভেতরে হিস্ট্রি টেবিল খোলে/বন্ধ হয়।
 * টেবিলের সারি সার্ভার থেকেই রেন্ডার হয়ে children হিসেবে আসে।
 */
export function ShippingHistoryToggle({
  title,
  count,
  children,
}: {
  title: string;
  count: number;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);

  return (
    <section className="rounded-2xl border bg-card shadow-sm">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls="shipping-history-panel"
        className="flex w-full items-center justify-between gap-3 rounded-2xl px-4 py-3.5 text-left transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 sm:px-5"
      >
        <span className="flex items-center gap-2">
          <History className="size-5 text-primary" />
          <span className="font-semibold">{title}</span>
          <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
            {count}
          </span>
        </span>
        <ChevronDown
          className={cn(
            "size-4 shrink-0 text-muted-foreground transition-transform duration-200",
            open && "rotate-180"
          )}
          strokeWidth={1.75}
        />
      </button>

      {open && (
        <div
          id="shipping-history-panel"
          className="border-t px-4 py-4 sm:px-5"
        >
          {children}
        </div>
      )}
    </section>
  );
}
