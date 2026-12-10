import type { Metadata } from "next";
import { Geist, Geist_Mono, Hind_Siliguri } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getLocale } from "next-intl/server";
import { Toaster } from "@/components/ui/sonner";
import { ChatWidget } from "@/components/support/chat-widget";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { MobileNav } from "@/components/layout/mobile-nav";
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

const bengali = Hind_Siliguri({
  variable: "--font-bengali",
  subsets: ["bengali", "latin"],
  // ৩০০ ওয়েট কোথাও ব্যবহার হয় না — অপ্রয়োজনীয় ফন্ট ফাইল নামানো বন্ধ
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: {
    default: "TemoBay — ই-কমার্স ও মার্কেটপ্লেস",
    template: "%s | TemoBay",
  },
  description:
    "TemoBay — বাংলাদেশের সেরা অনলাইন শপিং প্ল্যাটফর্ম। ইলেকট্রনিক্স, ফ্যাশন, হোম অ্যান্ড লিভিং সহ হাজারো প্রোডাক্ট।",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();

  return (
    <html
      lang={locale}
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} ${bengali.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col" suppressHydrationWarning>
        <NextIntlClientProvider>
          <Header />
          <main className="flex-1">{children}</main>
          <Footer />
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
