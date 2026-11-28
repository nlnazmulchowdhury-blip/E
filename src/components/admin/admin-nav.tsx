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
        <span className="truncate text-sm font-medium">
          {activeLabel ?? "মেনু"}
        </span>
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
            className="max-h-[70vh] overflow-y-auto border-t bg-background shadow-lg"
          >
            <div className="mx-auto grid max-w-7xl gap-0.5 px-2 py-2">
              {items.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className={cn(
                    "flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors",
                    isActive(item)
                      ? "bg-primary/10 font-medium text-primary"
                      : "text-muted-foreground hover:bg-muted"
                  )}
                >
                  {item.icon}
                  {item.label}
                </Link>
              ))}
            </div>
          </div>
        </>
      )}
    </nav>
  );
}
