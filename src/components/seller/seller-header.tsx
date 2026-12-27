import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Bell, CircleHelp, Plus, User } from "lucide-react";
import { signOut } from "@/auth";
import { prisma } from "@/lib/prisma";
import { LocaleSwitcher } from "@/components/layout/locale-switcher";
import { SellerWalletChip } from "@/components/seller/seller-wallet-chip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

// শুধু সেলার প্যানেলের নিজের হেডার — মূল ওয়েবসাইটের হেডার থেকে আলাদা
export async function SellerHeader({
  shopName,
  shopLogoUrl,
  userName,
  userEmail,
  userId,
  balance,
}: {
  shopName: string;
  shopLogoUrl?: string | null;
  userName: string;
  userEmail: string | null;
  userId: string;
  balance: number | string;
}) {
  const t = await getTranslations("SellerNav");
  const unread = await prisma.notification.count({ where: { userId, read: false } });
  const unreadLabel = unread > 99 ? "99+" : String(unread);

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-navy text-white">
      <div className="flex h-14 w-full items-center gap-2 px-4 sm:gap-3">
        <Link href="/seller" className="flex shrink-0 items-center" aria-label="TemoBay">
          <img
            src="/temobay-logo-light.png"
            alt="TemoBay"
            width={384}
            height={81}
            className="h-6 w-auto sm:h-7"
          />
        </Link>
        <span className="hidden rounded-full bg-primary px-2.5 py-0.5 text-[11px] font-semibold text-navy md:inline-flex">
          {t("panelTitle")}
        </span>

        <div className="ml-auto flex min-w-0 items-center gap-1.5 sm:gap-2.5">
          {/* ওয়ালেট ব্যালেন্স — ক্লিকে দেখা যায়/লুকায় */}
          <span className="hidden lg:inline-flex">
            <SellerWalletChip
              balance={balance}
              walletLabel={t("wallet")}
              showLabel={t("showBalance")}
              hideLabel={t("hideBalance")}
            />
          </span>

          {/* দ্রুত পণ্য যোগ */}
          <Link
            href="/seller/products/new"
            className="hidden items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-navy transition-colors hover:bg-primary/90 md:inline-flex"
          >
            <Plus className="size-[18px]" strokeWidth={2} />
            {t("addProduct")}
          </Link>

          {/* হেল্প ও সাপোর্ট */}
          <Link
            href="/seller/help"
            title={t("help")}
            aria-label={t("help")}
            className="hidden size-9 items-center justify-center rounded-lg text-white/85 transition-colors hover:bg-white/10 hover:text-white sm:inline-flex"
          >
            <CircleHelp className="size-[18px]" strokeWidth={1.8} />
          </Link>

          {/* নোটিফিকেশন */}
          <Link
            href="/seller/notifications"
            title={t("notifications")}
            aria-label={t("notifications")}
            className="relative inline-flex size-9 items-center justify-center rounded-lg text-white/85 transition-colors hover:bg-white/10 hover:text-white"
          >
            <Bell className="size-[18px]" strokeWidth={1.8} />
            {unread > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold leading-4 text-navy">
                {unreadLabel}
              </span>
            )}
          </Link>

          <span className="hidden sm:inline-flex">
            <LocaleSwitcher tone="dark" />
          </span>

          {/* প্রোফাইল ড্রপডাউন */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label={t("account")}
                className="flex size-9 items-center justify-center overflow-hidden rounded-full border border-white/20 bg-white/10 text-white transition-colors hover:bg-white/20"
              >
                {shopLogoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={shopLogoUrl} alt="" className="size-full object-cover" />
                ) : (
                  <User className="size-[18px]" strokeWidth={1.8} />
                )}
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel className="space-y-0.5">
                <p className="truncate text-sm font-semibold">{userName}</p>
                {userEmail && <p className="truncate text-xs font-normal text-muted-foreground">{userEmail}</p>}
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link href="/seller/shop">{t("shop")}</Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href="/seller/products/new">{t("addProduct")}</Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href="/seller/earnings">{t("earnings")}</Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href="/seller/settings">{t("settings")}</Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href="/seller/help">{t("help")}</Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link href="/" target="_blank" rel="noopener noreferrer">{t("backToSite")}</Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild className="sm:hidden">
                <div className="w-full">
                  <LocaleSwitcher tone="dark" />
                </div>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <form
                action={async () => {
                  "use server";
                  await signOut({ redirectTo: "/" });
                }}
              >
                <DropdownMenuItem asChild>
                  <button type="submit" className="w-full cursor-pointer">
                    {t("logout")}
                  </button>
                </DropdownMenuItem>
              </form>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
}
