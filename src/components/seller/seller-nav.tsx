"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import {
  LayoutDashboard,
  Package,
  PackagePlus,
  ShoppingBag,
  RotateCcw,
  BarChart3,
  Wallet,
  Receipt,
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
  ChevronDown,
  Upload,
} from "lucide-react";
import { cn } from "@/lib/utils";

type NavChild = {
  href: string;
  key: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  exact?: boolean;
  exclude?: string[];
};

type NavEntry =
  | {
      href: string;
      key: string;
      icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
      exact?: boolean;
      exclude?: string[];
    }
  | {
      key: string;
      icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
      children: NavChild[];
    };

const ALL_NAV_ITEMS: NavEntry[] = [
  { href: "/seller/shop", key: "shop", icon: Store },
  { href: "/seller", key: "dashboard", icon: LayoutDashboard, exact: true },
  {
    key: "products",
    icon: Package,
    children: [
      { href: "/seller/products", key: "allProducts", icon: Package, exclude: ["/seller/products/new", "/seller/products/bulk", "/seller/products/bulk-upload"] },
      { href: "/seller/products/new", key: "addProduct", icon: PackagePlus },
      { href: "/seller/products/bulk-upload", key: "bulkUpload", icon: Upload },
    ],
  },
  {
    key: "orders",
    icon: ShoppingBag,
    children: [
      { href: "/seller/orders", key: "orders", icon: ShoppingBag },
      { href: "/seller/shipping", key: "shipping", icon: Truck },
      { href: "/seller/returns", key: "returnOrders", icon: RotateCcw },
    ],
  },
  { href: "/seller/analytics", key: "analytics", icon: BarChart3 },
  {
    key: "wallet",
    icon: Wallet,
    children: [
      { href: "/seller/earnings", key: "earnings", icon: Wallet },
      { href: "/seller/transactions", key: "transactions", icon: Receipt },
      { href: "/seller/payment-methods", key: "paymentMethods", icon: CreditCard },
    ],
  },
  {
    key: "customersGroup",
    icon: Users,
    children: [
      { href: "/seller/customers", key: "customers", icon: Users },
      { href: "/seller/reviews", key: "reviews", icon: Star },
    ],
  },
  {
    key: "marketingGroup",
    icon: Megaphone,
    children: [
      { href: "/seller/marketing", key: "marketing", icon: Megaphone },
      { href: "/seller/coupons", key: "coupons", icon: Ticket },
      { href: "/seller/ads", key: "ads", icon: Megaphone },
      { href: "/seller/insights", key: "insights", icon: Megaphone },
    ],
  },
  {
    key: "account",
    icon: Settings,
    children: [
      { href: "/seller/staff", key: "staff", icon: UserCog },
      { href: "/seller/settings", key: "settings", icon: Settings },
    ],
  },
  {
    key: "supportGroup",
    icon: LifeBuoy,
    children: [
      { href: "/seller/notifications", key: "notifications", icon: Bell },
      { href: "/seller/help", key: "help", icon: LifeBuoy },
    ],
  },
];

function isChildActive(child: NavChild, pathname: string) {
  if (child.exact) return pathname === child.href;
  if (child.exclude?.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return false;
  return pathname === child.href || pathname.startsWith(`${child.href}/`);
}

function isGroupActive(entry: Extract<NavEntry, { children: NavChild[] }>, pathname: string) {
  return entry.children.some((c) => isChildActive(c, pathname));
}

// অ্যাডমিন-বন্ধ করা মডিউল মেনু থেকে বাদ দিই
function filterByEnabled(entries: NavEntry[], enabled: Record<string, boolean>): NavEntry[] {
  const out: NavEntry[] = [];
  for (const entry of entries) {
    if ("children" in entry) {
      const children = entry.children.filter((c) => enabled[c.key] !== false);
      if (children.length > 0) out.push({ ...entry, children });
    } else if (enabled[entry.key] !== false) {
      out.push(entry);
    }
  }
  return out;
}

function flattenEntries(entries: NavEntry[]): NavChild[] {
  const out: NavChild[] = [];
  for (const e of entries) {
    if ("children" in e) out.push(...e.children);
    else out.push(e as NavChild);
  }
  return out;
}

export function SellerNav({
  variant,
  enabledModules = {},
}: {
  variant: "sidebar" | "mobile";
  enabledModules?: Record<string, boolean>;
}) {
  const t = useTranslations("SellerNav");
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const items = useMemo(() => filterByEnabled(ALL_NAV_ITEMS, enabledModules), [enabledModules]);

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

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

  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    for (const e of ALL_NAV_ITEMS) {
      if ("children" in e) init[e.key] = isGroupActive(e, pathname);
    }
    return init;
  });

  // pathname change হলে অ্যাক্টিভ গ্রুপ খোলা রাখা
  useEffect(() => {
    setOpenGroups((prev) => {
      const next = { ...prev };
      for (const e of items) {
        if ("children" in e && isGroupActive(e, pathname)) next[e.key] = true;
      }
      return next;
    });
  }, [pathname, items]);

  const toggleGroup = (key: string) =>
    setOpenGroups((prev) => ({ ...prev, [key]: !prev[key] }));

  if (variant === "mobile") {
    const allItems = flattenEntries(items);
    const activeLabel = allItems.find((item) => isChildActive(item, pathname));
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

        <div
          aria-hidden
          onClick={() => setDrawerOpen(false)}
          className={cn(
            "fixed inset-0 z-[60] bg-black/50 transition-opacity duration-200 ease-out md:hidden",
            drawerOpen ? "opacity-100" : "pointer-events-none opacity-0"
          )}
        />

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
              {items.map((entry) => {
                if ("children" in entry) {
                  const groupActive = isGroupActive(entry, pathname);
                  const open = openGroups[entry.key] ?? groupActive;
                  return (
                    <li key={entry.key}>
                      <button
                        type="button"
                        onClick={() => toggleGroup(entry.key)}
                        aria-expanded={open}
                        className={cn(
                          "flex w-full items-center gap-4 rounded-full px-3 py-2.5 text-sm font-medium transition-colors",
                          groupActive ? "text-primary" : "text-foreground hover:bg-muted"
                        )}
                      >
                        <entry.icon className="size-5 shrink-0" strokeWidth={groupActive ? 2 : 1.75} />
                        <span className="flex-1 truncate text-left">{t(entry.key)}</span>
                        <ChevronDown
                          className={cn("size-4 shrink-0 transition-transform", open && "rotate-180")}
                        />
                      </button>
                      {open && (
                        <ul className="ml-6 mt-0.5 space-y-0.5">
                          {entry.children.map((child) => {
                            const active = isChildActive(child, pathname);
                            return (
                              <li key={child.href}>
                                <Link
                                  href={child.href}
                                  onClick={() => setDrawerOpen(false)}
                                  aria-current={active ? "page" : undefined}
                                  className={cn(
                                    "flex items-center gap-3 rounded-full px-3 py-2 text-sm font-medium transition-colors",
                                    active ? "bg-primary/10 text-primary" : "text-foreground hover:bg-muted"
                                  )}
                                >
                                  <child.icon className="size-4 shrink-0" strokeWidth={active ? 2 : 1.75} />
                                  <span className="truncate">{t(child.key)}</span>
                                </Link>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </li>
                  );
                }
                const item = entry as NavChild;
                const active = isChildActive(item, pathname);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => setDrawerOpen(false)}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex items-center gap-4 rounded-full px-3 py-2.5 text-sm font-medium transition-colors",
                        active ? "bg-primary/10 text-primary" : "text-foreground hover:bg-muted"
                      )}
                    >
                      <item.icon className="size-5 shrink-0" strokeWidth={active ? 2 : 1.75} />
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
    <nav className="space-y-1 pr-1" aria-label={t("menu")}>
      {items.map((entry) => {
        if ("children" in entry) {
          const groupActive = isGroupActive(entry, pathname);
          const open = openGroups[entry.key] ?? groupActive;
          return (
            <div key={entry.key} className="space-y-1">
              <button
                type="button"
                onClick={() => toggleGroup(entry.key)}
                aria-expanded={open}
                className={cn(
                  "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  groupActive ? "text-primary" : "text-muted-foreground hover:bg-primary/5 hover:text-foreground"
                )}
              >
                <entry.icon className="size-4" />
                <span className="flex-1 text-left">{t(entry.key)}</span>
                <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} />
              </button>
              {open && (
                <div className="ml-4 space-y-1">
                  {entry.children.map((child) => {
                    const active = isChildActive(child, pathname);
                    return (
                      <Link
                        key={child.href}
                        href={child.href}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                          active ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-primary/5 hover:text-foreground"
                        )}
                      >
                        <child.icon className="size-4" />
                        {t(child.key)}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          );
        }
        const item = entry as NavChild;
        const active = isChildActive(item, pathname);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              active ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-primary/5 hover:text-foreground"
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
