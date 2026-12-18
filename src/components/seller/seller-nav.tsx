"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import {
  LayoutDashboard,
  Package,
  PackagePlus,
  ShoppingBag,
  RotateCcw,
  BarChart3,
  Wallet,
  Users,
  Megaphone,
  Ticket,
  Star,
  Store,
  Truck,
  UserCog,
  Bell,
  Settings,
  CreditCard,
  LifeBuoy,
  MoreHorizontal,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/seller/shop", key: "shop", icon: Store },
  { href: "/seller", key: "dashboard", icon: LayoutDashboard, exact: true },
  { href: "/seller/products/new", key: "addProduct", icon: PackagePlus },
  { href: "/seller/products", key: "products", icon: Package, exclude: ["/seller/products/new"] },
  { href: "/seller/orders", key: "orders", icon: ShoppingBag },
  { href: "/seller/shipping", key: "shipping", icon: Truck },
  { href: "/seller/returns", key: "returnOrders", icon: RotateCcw },
  { href: "/seller/analytics", key: "analytics", icon: BarChart3 },
  { href: "/seller/earnings", key: "earnings", icon: Wallet },
  { href: "/seller/payment-methods", key: "paymentMethods", icon: CreditCard },
  { href: "/seller/customers", key: "customers", icon: Users },
  { href: "/seller/marketing", key: "marketing", icon: Megaphone },
  { href: "/seller/coupons", key: "coupons", icon: Ticket },
  { href: "/seller/reviews", key: "reviews", icon: Star },
  { href: "/seller/staff", key: "staff", icon: UserCog },
  { href: "/seller/notifications", key: "notifications", icon: Bell },
  { href: "/seller/settings", key: "settings", icon: Settings },
  { href: "/seller/help", key: "help", icon: LifeBuoy },
] as const;

// আইটেমের `exact` ফ্ল্যাগ আগে কেউ পড়ত না — তাই কোন পেজে আছেন বোঝা যেত না,
// আর মোবাইলে সেলার প্যানেলের কোনো নেভিগেশনই ছিল না
export function SellerNav({ variant }: { variant: "sidebar" | "mobile" }) {
  const t = useTranslations("SellerNav");
  const pathname = usePathname();
  // মোবাইলে উপরের বারের থ্রি-ডট বাটনে ক্লিক করলে বাম দিক থেকে স্লাইড-ইন ড্রয়ার খোলে
  // (ইউটিউবের সাইডবার নেভিগেশনের মতো)
  const [drawerOpen, setDrawerOpen] = useState(false);

  // অন্য পেজে গেলে ড্রয়ার নিজে থেকেই বন্ধ হবে
  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  // ড্রয়ার খোলা থাকলে Escape-এ বন্ধ + পেছনের পেজ স্ক্রল বন্ধ থাকে
  useEffect(() => {
    if (!drawerOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setDrawerOpen(false);
    }
    document.addEventListener("keydown", onKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [drawerOpen]);

  const isActive = (item: (typeof NAV_ITEMS)[number]) => {
    const { href } = item;
    if ("exact" in item && item.exact) return pathname === href;
    // "প্রোডাক্ট" আইটেমটি "পণ্য যুক্ত করুন" পেজে অ্যাক্টিভ হবে না
    if ("exclude" in item && item.exclude.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
      return false;
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  if (variant === "mobile") {
    const activeLabel = NAV_ITEMS.find((item) => isActive(item));
    return (
      <>
        <nav
          aria-label={t("menu")}
          className="fixed inset-x-0 top-14 z-40 border-b bg-background/95 backdrop-blur md:hidden"
        >
          <div className="mx-auto flex max-w-7xl items-center gap-2 px-4 py-1.5">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-expanded={drawerOpen}
              aria-controls="seller-mobile-drawer"
              aria-label={t("menu")}
              className="flex size-9 shrink-0 items-center justify-center rounded-lg border bg-card text-foreground transition-colors hover:bg-muted"
            >
              <MoreHorizontal className="size-5" />
            </button>
            <span className="min-w-0 flex-1 truncate text-sm font-medium">
              {activeLabel ? t(activeLabel.key) : t("menu")}
            </span>
          </div>
        </nav>

        {/* ব্যাকড্রপ — ট্যাপ করলে ড্রয়ার বন্ধ */}
        <div
          aria-hidden
          onClick={() => setDrawerOpen(false)}
          className={cn(
            "fixed inset-0 z-[60] bg-black/50 transition-opacity duration-200 ease-out md:hidden",
            drawerOpen ? "opacity-100" : "pointer-events-none opacity-0"
          )}
        />

        {/* বাম দিক থেকে স্লাইড-ইন ড্রয়ার */}
        <aside
          id="seller-mobile-drawer"
          aria-label={t("menu")}
          aria-hidden={!drawerOpen}
          inert={!drawerOpen}
          className={cn(
            "fixed inset-y-0 left-0 z-[60] flex w-72 max-w-[85vw] flex-col bg-background shadow-2xl transition-transform duration-200 ease-out md:hidden",
            drawerOpen ? "translate-x-0" : "-translate-x-full"
          )}
        >
          <div className="flex items-center justify-between border-b px-4 py-2.5">
            <span className="text-base font-semibold">{t("panelTitle")}</span>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label={t("closeMenu")}
              className="flex size-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <X className="size-5" />
            </button>
          </div>

          <nav className="flex-1 overflow-y-auto px-2 py-2">
            <ul className="space-y-0.5">
              {NAV_ITEMS.map((item) => {
                const active = isActive(item);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => setDrawerOpen(false)}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex items-center gap-4 rounded-full px-3 py-2.5 text-sm font-medium transition-colors",
                        active
                          ? "bg-primary/10 text-primary"
                          : "text-foreground hover:bg-muted"
                      )}
                    >
                      <item.icon
                        className="size-5 shrink-0"
                        strokeWidth={active ? 2 : 1.75}
                      />
                      <span className="truncate">{t(item.key)}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
            <div className="my-2 border-t" />
            <Link
              href="/"
              onClick={() => setDrawerOpen(false)}
              className="flex items-center rounded-full px-3 py-2.5 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              {t("backToSite")}
            </Link>
          </nav>
        </aside>
      </>
    );
  }

  return (
    <nav className="sticky top-32 space-y-1" aria-label={t("menu")}>
      {NAV_ITEMS.map((item) => {
        const active = isActive(item);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              active
                ? "bg-primary/10 text-primary"
                : "text-muted-foreground hover:bg-primary/5 hover:text-foreground"
            )}
          >
            <item.icon className="size-4" />
            {t(item.key)}
          </Link>
        );
      })}
      <Link
        href="/"
        className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-primary/5 hover:text-foreground"
      >
        {t("backToSite")}
      </Link>
    </nav>
  );
}
