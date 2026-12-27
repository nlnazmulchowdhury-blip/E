"use client";

import { usePathname } from "next/navigation";

// সেলার ও অ্যাডমিন প্যানেলে মূল ওয়েবসাইটের হেডার দেখানো হয় না
const PANEL_PREFIXES = ["/seller", "/admin"];

export function HideOnPanels({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isPanel = PANEL_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
  if (isPanel) return null;
  return children;
}
