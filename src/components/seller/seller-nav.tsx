"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Package,
  ShoppingBag,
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
  { href: "/seller/shop", label: "My Shop", icon: Store },
  { href: "/seller", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { href: "/seller/products", label: "Products", icon: Package },
  { href: "/seller/orders", label: "Orders", icon: ShoppingBag },
  { href: "/seller/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/seller/earnings", label: "Income & Wallet", icon: Wallet },
  { href: "/seller/payment-methods", label: "Payment Methods", icon: CreditCard },
  { href: "/seller/customers", label: "Customers", icon: Users },
  { href: "/seller/marketing", label: "Marketing & Promotion", icon: Megaphone },
  { href: "/seller/coupons", label: "Coupons & Discounts", icon: Ticket },
  { href: "/seller/reviews", label: "Reviews & Ratings", icon: Star },
  { href: "/seller/shipping", label: "Shipping", icon: Truck },
  { href: "/seller/staff", label: "Staff Management", icon: UserCog },
  { href: "/seller/reports", label: "Reports", icon: FileText },
  { href: "/seller/notifications", label: "Notifications", icon: Bell },
  { href: "/seller/settings", label: "Settings", icon: Settings },
  { href: "/seller/help", label: "Help & Support", icon: LifeBuoy },
];

// আইটেমের `exact` ফ্ল্যাগ আগে কেউ পড়ত না — তাই কোন পেজে আছেন বোঝা যেত না,
// আর মোবাইলে সেলার প্যানেলের কোনো নেভিগেশনই ছিল না
export function SellerNav({ variant }: { variant: "sidebar" | "mobile" }) {
  const pathname = usePathname();

  const isActive = (href: string, exact?: boolean) =>
    exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

  if (variant === "mobile") {
    return (
      <div className="-mx-4 mb-5 overflow-x-auto px-4 md:hidden">
        <nav className="flex w-max gap-1.5" aria-label="সেলার মেনু">
          {NAV_ITEMS.map((item) => {
            const active = isActive(item.href, item.exact);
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
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>
    );
  }

  return (
    <nav className="sticky top-32 space-y-1" aria-label="সেলার মেনু">
      {NAV_ITEMS.map((item) => {
        const active = isActive(item.href, item.exact);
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
            {item.label}
          </Link>
        );
      })}
      <Link
        href="/"
        className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-primary/5 hover:text-foreground"
      >
        ← সাইটে ফিরুন
      </Link>
    </nav>
  );
}
