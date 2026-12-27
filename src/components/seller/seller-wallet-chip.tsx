"use client";

import { useEffect, useState } from "react";
import { Eye, EyeOff, Wallet } from "lucide-react";
import { formatBDT } from "@/lib/format";

// বিকাশ/নগদের মতো — ব্যালেন্স শুরুতে ঢাকা থাকে, চোখে ক্লিক করলে দেখা যায়
export function SellerWalletChip({
  balance,
  walletLabel,
  showLabel,
  hideLabel,
}: {
  balance: number | string;
  walletLabel: string;
  showLabel: string;
  hideLabel: string;
}) {
  const [shown, setShown] = useState(false);

  // দেখানোর ৪ সেকেন্ড পর নিজে নিজেই আবার লুকিয়ে যায়
  useEffect(() => {
    if (!shown) return;
    const timer = setTimeout(() => setShown(false), 4000);
    return () => clearTimeout(timer);
  }, [shown]);

  return (
    <button
      type="button"
      onClick={() => setShown((v) => !v)}
      aria-pressed={shown}
      aria-label={shown ? hideLabel : showLabel}
      title={shown ? hideLabel : showLabel}
      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-white/15"
    >
      <Wallet className="size-[18px] text-primary" strokeWidth={1.8} />
      <span className="sr-only">{walletLabel}</span>
      <span className="tabular-nums">{shown ? formatBDT(balance) : "৳ ••••••"}</span>
      {shown ? (
        <EyeOff className="size-4 text-white/70" strokeWidth={1.8} />
      ) : (
        <Eye className="size-4 text-white/70" strokeWidth={1.8} />
      )}
    </button>
  );
}
