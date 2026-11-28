import type { ReactNode } from "react";
import Link from "next/link";
import { RotateCcw, Truck } from "lucide-react";

// লগইন ও রেজিস্টার — দুটো পেজেই একই হিরো প্যানেল ও সাদা শিট
export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="grid w-full max-w-5xl overflow-hidden rounded-[28px] border border-border/70 bg-card shadow-[0_30px_70px_-40px_rgba(26,43,74,0.45)] md:grid-cols-[0.95fr_1fr]">
      {/* হিরো প্যানেল — মোবাইলে উপরে সরু ব্যানার, ডেস্কটপে বাঁ পাশ */}
      <div className="relative isolate h-48 overflow-hidden bg-[#fbe6d8] sm:h-60 md:h-auto md:min-h-[540px]">
        <img
          src="/images/login-courier.jpg"
          alt=""
          aria-hidden="true"
          className="absolute inset-0 size-full object-cover object-[58%_42%] md:scale-105 md:object-[60%_62%] lg:scale-[1.22]"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#fbe6d8] via-[#fbe6d8]/45 to-transparent" />
        <div className="relative flex h-full flex-col justify-between p-6 sm:p-8 md:p-10">
          <Link href="/" aria-label="TemoBay" className="hidden w-fit md:inline-flex">
            <img
              src="/temobay-logo.png"
              alt="TemoBay"
              width={608}
              height={128}
              className="h-8 w-auto md:h-9"
            />
          </Link>

          <div className="hidden flex-wrap gap-2 md:flex">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-card/85 px-3 py-1.5 text-xs font-medium text-navy shadow-sm backdrop-blur">
              <Truck className="size-3.5 text-brand" />
              সারাদেশে দ্রুত ডেলিভারি
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-card/85 px-3 py-1.5 text-xs font-medium text-navy shadow-sm backdrop-blur">
              <RotateCcw className="size-3.5 text-brand" />
              ৭ দিনের রিটার্ন
            </span>
          </div>
        </div>
      </div>

      {/* ফর্ম প্যানেল — মোবাইলে হিরোর উপরে উঠে আসা সাদা শিট */}
      <div className="relative -mt-7 rounded-t-[28px] bg-card px-5 pb-8 pt-7 shadow-[0_-12px_30px_-24px_rgba(26,43,74,0.45)] sm:px-8 md:mt-0 md:flex md:flex-col md:justify-center md:rounded-none md:px-10 md:py-12 md:shadow-none">
        {children}
      </div>
    </div>
  );
}

export const authFieldClass =
  "h-12 w-full rounded-full border border-transparent bg-muted/60 pl-11 text-sm text-foreground outline-none transition placeholder:text-muted-foreground/80 focus:border-brand focus:bg-card focus:ring-4 focus:ring-brand/15";

export const authFieldErrorClass =
  "border-destructive/50 bg-destructive/5 focus:border-destructive focus:ring-destructive/15";
