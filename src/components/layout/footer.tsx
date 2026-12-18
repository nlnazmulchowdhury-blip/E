"use client";

import Link from "next/link";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { ChevronDown } from "lucide-react";

export type FooterSettings = {
  tagline?: string;
  hotline?: string;
  email?: string;
  address?: string;
  paymentMethods?: string;
  copyright?: string;
  showQuickLinks?: boolean;
  showCustomerService?: boolean;
  showContact?: boolean;
  showPaymentMethods?: boolean;
};

function FooterColumn({
  title,
  children,
  defaultOpen = true,
}: {
  title: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-[#2f2f2f] last:border-b-0 sm:border-b-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between py-3 text-left text-sm font-semibold text-white sm:pointer-events-none sm:py-0"
      >
        {title}
        <ChevronDown
          className={cn(
            "size-4 text-[#8f8f8f] transition-transform sm:hidden",
            open && "rotate-180"
          )}
        />
      </button>
      <div
        className={cn(
          "overflow-hidden transition-all sm:block",
          open ? "max-h-96 pb-4 sm:pb-0" : "max-h-0 sm:max-h-none"
        )}
      >
        {children}
      </div>
    </div>
  );
}

export function Footer({ settings }: { settings?: FooterSettings }) {
  const t = useTranslations("Footer");

  const tagline = settings?.tagline ?? t("tagline");
  const hotline = settings?.hotline ?? t("hotline");
  const email = settings?.email ?? t("email");
  const address = settings?.address ?? t("address");
  const paymentMethods = settings?.paymentMethods ?? t("paymentMethods");
  const copyright = settings?.copyright ?? t("copyright");

  const showQuickLinks = settings?.showQuickLinks !== false;
  const showCustomerService = settings?.showCustomerService !== false;
  const showContact = settings?.showContact !== false;
  const showPaymentMethods = settings?.showPaymentMethods !== false;

  return (
    <footer className="border-t border-[#2f2f2f] bg-[#1d1d1d] text-[#b8b8b8]">
      <div className="mx-auto max-w-7xl px-4 py-6 sm:py-8">
        {/* মোবাইলে accordion, ডেস্কটপে ৪ কলাম */}
        <div className="grid gap-0 sm:grid-cols-2 lg:grid-cols-4 sm:gap-8">
          {/* ব্র্যান্ড */}
          <div className="pb-4 sm:pb-0">
            <div className="inline-flex items-center">
              <img
                src="/temobay-logo-light.png"
                alt="TemoBay"
                width={384}
                height={81}
                className="h-7 w-auto"
              />
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#8f8f8f] sm:text-sm">
              {tagline}
            </p>
          </div>

          {showQuickLinks && (
            <FooterColumn title={t("quickLinks")}>
              <ul className="mt-0 space-y-2 text-sm text-[#8f8f8f] sm:mt-3">
                <li><Link href="/categories" className="hover:text-white">{t("allCategories")}</Link></li>
                <li><Link href="/search?q=" className="hover:text-white">{t("productSearch")}</Link></li>
                <li><Link href="/cart" className="hover:text-white">{t("cart")}</Link></li>
                <li><Link href="/wishlist" className="hover:text-white">{t("wishlist")}</Link></li>
                <li><Link href="/account/orders" className="hover:text-white">{t("orderTracking")}</Link></li>
                <li><Link href="/become-seller" className="font-medium text-brand hover:text-white">{t("becomeSeller")}</Link></li>
                <li><Link href="/become-admin" className="font-medium text-brand hover:text-white">{t("becomeAdmin")}</Link></li>
              </ul>
            </FooterColumn>
          )}

          {showCustomerService && (
            <FooterColumn title={t("customerService")}>
              <ul className="mt-0 space-y-2 text-sm text-[#8f8f8f] sm:mt-3">
                <li>{t("helpCenter")}</li>
                <li>{t("returnPolicy")}</li>
                <li>{t("shippingPolicy")}</li>
                <li>{t("privacyPolicy")}</li>
                <li>{t("terms")}</li>
              </ul>
            </FooterColumn>
          )}

          {showContact && (
            <FooterColumn title={t("contact")}>
              <ul className="mt-0 space-y-2 text-sm text-[#8f8f8f] sm:mt-3">
                <li>{hotline}</li>
                <li>{email}</li>
                <li>{address}</li>
                {showPaymentMethods && (
                  <li className="pt-1 text-xs">{paymentMethods}</li>
                )}
              </ul>
            </FooterColumn>
          )}
        </div>
      </div>
      <div className="border-t border-[#2f2f2f] py-3 text-center text-[11px] text-[#8f8f8f] sm:py-4 sm:text-xs">
        © {new Date().getFullYear()} TemoBay — {copyright}
      </div>
    </footer>
  );
}
