import type { Metadata } from "next";
import { Geist, Geist_Mono, Hind_Siliguri, Inter } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { Toaster } from "@/components/ui/sonner";
import { ChatWidget } from "@/components/support/chat-widget";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { getSiteSetting, SITE_SETTING_KEYS } from "@/lib/site-settings";
import { MobileNav } from "@/components/layout/mobile-nav";
import { HideOnPanels } from "@/components/layout/hide-on-panels";
import { config } from "@fortawesome/fontawesome-svg-core";
import "@fortawesome/fontawesome-svg-core/styles.css";
import "./globals.css";

// Font Awesome-এর CSS Next-এর সাথে নিজে থেকে ইনজেক্ট না করে এই ইমপোর্ট থেকেই আসে
config.autoAddCss = false;

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

/** টাইপোগ্রাফি স্কেলের ল্যাটিন ফন্ট — বাংলা অক্ষর Hind Siliguri-তে ফলব্যাক করে */
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const bengali = Hind_Siliguri({
  variable: "--font-bengali",
  subsets: ["bengali", "latin"],
  // ৩০০ ওয়েট কোথাও ব্যবহার হয় না — অপ্রয়োজনীয় ফন্ট ফাইল নামানো বন্ধ
  weight: ["400", "500", "600", "700"],
});

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Meta");
  return {
    title: {
      default: t("title"),
      template: "%s | TemoBay",
    },
    description: t("description"),
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();

  const [tagline, hotline, email, address, paymentMethods, copyright, showQuickLinks, showCustomerService, showContact, showPaymentMethods] =
    await Promise.all([
      getSiteSetting<string>(SITE_SETTING_KEYS.footerTagline),
      getSiteSetting<string>(SITE_SETTING_KEYS.footerHotline),
      getSiteSetting<string>(SITE_SETTING_KEYS.footerEmail),
      getSiteSetting<string>(SITE_SETTING_KEYS.footerAddress),
      getSiteSetting<string>(SITE_SETTING_KEYS.footerPaymentMethods),
      getSiteSetting<string>(SITE_SETTING_KEYS.footerCopyright),
      getSiteSetting<boolean>(SITE_SETTING_KEYS.footerShowQuickLinks),
      getSiteSetting<boolean>(SITE_SETTING_KEYS.footerShowCustomerService),
      getSiteSetting<boolean>(SITE_SETTING_KEYS.footerShowContact),
      getSiteSetting<boolean>(SITE_SETTING_KEYS.footerShowPaymentMethods),
    ]);

  return (
    <html
      lang={locale}
      suppressHydrationWarning
      className={`${inter.variable} ${geistSans.variable} ${geistMono.variable} ${bengali.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col" suppressHydrationWarning>
        <NextIntlClientProvider>
          <HideOnPanels>
            <Header />
          </HideOnPanels>
          <main className="flex-1">{children}</main>
          <Footer
            settings={{
              tagline: tagline ?? undefined,
              hotline: hotline ?? undefined,
              email: email ?? undefined,
              address: address ?? undefined,
              paymentMethods: paymentMethods ?? undefined,
              copyright: copyright ?? undefined,
              showQuickLinks: showQuickLinks ?? undefined,
              showCustomerService: showCustomerService ?? undefined,
              showContact: showContact ?? undefined,
              showPaymentMethods: showPaymentMethods ?? undefined,
            }}
          />
          {/* মোবাইল বটম-নেভের জন্য জায়গা */}
          <div className="h-16 md:hidden" aria-hidden="true" />
          <MobileNav />
          <Toaster richColors position="top-center" />
          <ChatWidget />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
