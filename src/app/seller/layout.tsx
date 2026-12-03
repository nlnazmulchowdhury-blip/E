import Link from "next/link";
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
  LifeBuoy,
} from "lucide-react";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";

const NAV_ITEMS = [
  { href: "/seller/shop", label: "My Shop", icon: Store },
  { href: "/seller", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { href: "/seller/products", label: "Products", icon: Package },
  { href: "/seller/orders", label: "Orders", icon: ShoppingBag },
  { href: "/seller/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/seller/earnings", label: "Income & Wallet", icon: Wallet },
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

export default async function SellerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const profile = await prisma.sellerProfile.findUnique({
    where: { userId: session.user.id },
    include: { shop: true },
  });
  // SUSPENDED/REJECTED সেলার ভেতরে ঢুকতে পারবে না
  if (!profile || profile.status !== "APPROVED" || !profile.shop) {
    redirect("/access-denied");
  }

  return (
    <div className="mx-auto flex max-w-7xl gap-8 px-4 py-8">
      <aside className="hidden w-56 shrink-0 md:block">
        <div className="mb-4 flex items-center gap-3 rounded-xl border bg-card p-3">
          {profile.shop.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={profile.shop.logoUrl} alt="" className="size-9 rounded-lg object-cover" />
          ) : (
            <span className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-sm font-bold text-primary">
              {profile.shop.name.charAt(0)}
            </span>
          )}
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{profile.shop.name}</p>
            <p className="text-xs text-muted-foreground">সেলার প্যানেল</p>
          </div>
        </div>
        <nav className="sticky top-32 space-y-1">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-primary/5 hover:text-foreground"
            >
              <item.icon className="size-4" />
              {item.label}
            </Link>
          ))}
          <Link
            href="/"
            className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-primary/5 hover:text-foreground"
          >
            ← সাইটে ফিরুন
          </Link>
        </nav>
      </aside>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
