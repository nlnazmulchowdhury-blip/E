"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MoreHorizontal } from "lucide-react";
import { cn } from "@/lib/utils";

export type AdminNavItem = {
  href: string;
  label: string;
  exact?: boolean;
  icon: React.ReactNode;
};

// ফোনে সাইডবার লুকানো থাকে — উপরের বারে থ্রি-ডট বাটন, তাতে ক্লিক করলে
// পুরো অ্যাডমিন সেকশন-লিস্ট খোলে (ডেস্কটপে সাইডবারই যথেষ্ট)
export function AdminNav({ items }: { items: AdminNavItem[] }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  // অন্য পেজে গেলে মেনু নিজে থেকেই বন্ধ হবে
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  const isActive = (item: AdminNavItem) =>
    item.exact ? pathname === item.href : pathname.startsWith(item.href);

  const activeLabel = items.find(isActive)?.label;

  return (
    <nav
      aria-label="অ্যাডমিন মেনু"
      className="fixed inset-x-0 top-14 z-40 border-b bg-background/95 backdrop-blur md:hidden"
    >
      <div className="mx-auto flex max-w-7xl items-center gap-2 px-4 py-1.5">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls="admin-nav-menu"
          aria-label="সব অ্যাডমিন পেজ"
          className={cn(
            "flex size-9 shrink-0 items-center justify-center rounded-lg border transition-colors",
            open
              ? "border-primary bg-primary text-white"
              : "bg-card text-foreground hover:bg-muted"
          )}
        >
          <MoreHorizontal className="size-5" />
        </button>
        <span className="min-w-0 flex-1 truncate text-sm font-medium">
          {activeLabel ?? "মেনু"}
        </span>
        {/* পেজের প্রিভিউ কন্ট্রোল (ডিভাইস টগল / হাইড) এখানে বসে */}
        <div id="admin-nav-actions" className="flex shrink-0 items-center gap-1.5" />
      </div>

      {open && (
        <>
          {/* বাইরে ট্যাপ করলে মেনু বন্ধ */}
          <div
            aria-hidden
            onClick={() => setOpen(false)}
            className="fixed inset-0 -z-10"
          />
          <div
            id="admin-nav-menu"
            className="max-h-[70vh] overflow-y-auto border-t border-white/10 bg-[#141414] shadow-lg"
          >
            <div className="mx-auto grid max-w-7xl grid-cols-3 gap-2 px-3 py-3">
              {items.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className={cn(
                    "flex min-h-20 flex-col items-center justify-center gap-1.5 rounded-xl px-1.5 py-3 text-center text-xs leading-tight font-medium transition-colors",
                    isActive(item)
                      ? "bg-primary text-white"
                      : "bg-[#3a3a3a] text-white hover:bg-[#4a4a4a]"
                  )}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </Link>
              ))}
            </div>
          </div>
        </>
      )}
    </nav>
  );
}
