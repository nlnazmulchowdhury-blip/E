"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  LayoutDashboard,
  Package,
  BarChart3,
  Wallet,
  Users,
  Megaphone,
  Ticket,
  Star,
  Store,
  Truck,
  UserCog,
  FileText,
  Bell,
  Settings,
  CreditCard,
  LifeBuoy,
} from "lucide-react";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/seller/shop", key: "shop", icon: Store },
  { href: "/seller", key: "dashboard", icon: LayoutDashboard, exact: true },
  { href: "/seller/products", key: "products", icon: Package },
  { href: "/seller/shipping", key: "shipping", icon: Truck },
  { href: "/seller/analytics", key: "analytics", icon: BarChart3 },
  { href: "/seller/earnings", key: "earnings", icon: Wallet },
  { href: "/seller/payment-methods", key: "paymentMethods", icon: CreditCard },
  { href: "/seller/customers", key: "customers", icon: Users },
  { href: "/seller/marketing", key: "marketing", icon: Megaphone },
  { href: "/seller/coupons", key: "coupons", icon: Ticket },
  { href: "/seller/reviews", key: "reviews", icon: Star },
  { href: "/seller/staff", key: "staff", icon: UserCog },
  { href: "/seller/reports", key: "reports", icon: FileText },
  { href: "/seller/notifications", key: "notifications", icon: Bell },
  { href: "/seller/settings", key: "settings", icon: Settings },
  { href: "/seller/help", key: "help", icon: LifeBuoy },
] as const;

// আইটেমের `exact` ফ্ল্যাগ আগে কেউ পড়ত না — তাই কোন পেজে আছেন বোঝা যেত না,
// আর মোবাইলে সেলার প্যানেলের কোনো নেভিগেশনই ছিল না
export function SellerNav({ variant }: { variant: "sidebar" | "mobile" }) {
  const t = useTranslations("SellerNav");
  const pathname = usePathname();

  const isActive = (href: string, exact?: boolean) =>
    exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

  if (variant === "mobile") {
    return (
      <div className="-mx-4 mb-5 overflow-x-auto px-4 md:hidden">
        <nav className="flex w-max gap-1.5" aria-label={t("menu")}>
          {NAV_ITEMS.map((item) => {
            const active = isActive(item.href, "exact" in item && item.exact);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                  active
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-input text-muted-foreground hover:bg-primary/5 hover:text-foreground"
                )}
              >
                <item.icon className="size-3.5" />
                {t(item.key)}
              </Link>
            );
          })}
        </nav>
      </div>
    );
  }

  return (
    <nav className="sticky top-32 space-y-1" aria-label={t("menu")}>
      {NAV_ITEMS.map((item) => {
        const active = isActive(item.href, "exact" in item && item.exact);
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
