"use client";

import { useEffect, useState, useActionState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  RotateCcw,
  Truck,
} from "lucide-react";
import { loginAction, type AuthState } from "@/lib/actions/auth";
import { cn } from "@/lib/utils";

const REMEMBER_KEY = "temobay:login-email";

const fieldBase =
  "h-12 w-full rounded-full border border-transparent bg-muted/60 pl-11 text-sm text-foreground outline-none transition placeholder:text-muted-foreground/80 focus:border-brand focus:bg-card focus:ring-4 focus:ring-brand/15";

export function LoginForm({ registered }: { registered: boolean }) {
  const [state, formAction, pending] = useActionState<AuthState, FormData>(loginAction, {});
  const [email, setEmail] = useState("");
  const [remember, setRemember] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  // আগেরবার "লগইন রাখুন" টিক দিলে ইমেইলটা মনে রাখা হয়
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(REMEMBER_KEY);
      if (saved) {
        setEmail(saved);
        setRemember(true);
      }
    } catch {
      // localStorage বন্ধ থাকলেও লগইন কাজ করবে
    }
  }, []);

  function handleSubmit(formData: FormData) {
    try {
      if (remember) {
        window.localStorage.setItem(REMEMBER_KEY, String(formData.get("email") ?? ""));
      } else {
        window.localStorage.removeItem(REMEMBER_KEY);
      }
    } catch {
      // উপেক্ষা — সেশন ফ্লো এর উপর নির্ভর করে না
    }
    formAction(formData);
  }

  const emailError = state.errors?.email?.[0];
  const passwordError = state.errors?.password?.[0];

  return (
    <div className="grid w-full max-w-5xl overflow-hidden rounded-[28px] border border-border/70 bg-card shadow-[0_30px_70px_-40px_rgba(26,43,74,0.45)] md:grid-cols-[0.95fr_1fr]">
      {/* হিরো প্যানেল — মোবাইলে উপরে সরু ব্যানার, ডেস্কটপে বাঁ পাশ */}
      <div className="relative isolate h-48 overflow-hidden bg-[#fbe6d8] sm:h-60 md:h-auto md:min-h-[660px]">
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
        <div className="mb-6">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-brand">
            Welcome back
          </p>
          <h1 className="mt-1.5 text-2xl font-bold text-navy sm:text-3xl">আবার স্বাগতম</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            ইমেইল ও পাসওয়ার্ড দিয়ে আপনার অ্যাকাউন্টে প্রবেশ করুন।
          </p>
        </div>

        {registered && (
          <p className="mb-5 rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
            রেজিস্ট্রেশন সফল হয়েছে! এখন লগইন করুন।
          </p>
        )}

        <form action={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="email" className="sr-only">
              ইমেইল
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-muted-foreground" />
              <input
                id="email"
                name="email"
                type="email"
                required
                autoComplete="email"
                placeholder="ইমেইল দিন"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                aria-invalid={emailError ? true : undefined}
                className={cn(
                  fieldBase,
                  "pr-4",
                  emailError &&
                    "border-destructive/50 bg-destructive/5 focus:border-destructive focus:ring-destructive/15"
                )}
              />
            </div>
            {emailError && (
              <p className="mt-1.5 pl-4 text-xs text-destructive">{emailError}</p>
            )}
          </div>

          <div>
            <label htmlFor="password" className="sr-only">
              পাসওয়ার্ড
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-muted-foreground" />
              <input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                required
                autoComplete="current-password"
                placeholder="পাসওয়ার্ড"
                aria-invalid={passwordError ? true : undefined}
                className={cn(
                  fieldBase,
                  "pr-14",
                  passwordError &&
                    "border-destructive/50 bg-destructive/5 focus:border-destructive focus:ring-destructive/15"
                )}
              />
              <button
                type="button"
                onClick={() => setShowPassword((value) => !value)}
                aria-label={showPassword ? "পাসওয়ার্ড লুকান" : "পাসওয়ার্ড দেখান"}
                className="absolute right-1.5 top-1/2 flex size-9 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-navy"
              >
                {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
            {passwordError && (
              <p className="mt-1.5 pl-4 text-xs text-destructive">{passwordError}</p>
            )}
          </div>

          <div className="flex items-center justify-between gap-3 pt-0.5">
            <label className="flex cursor-pointer items-center gap-2 text-sm text-muted-foreground">
              <input
                type="checkbox"
                name="remember"
                checked={remember}
                onChange={(event) => setRemember(event.target.checked)}
                className="size-4 cursor-pointer rounded border-border accent-brand"
              />
              লগইন রাখুন
            </label>
            <a
              href="mailto:support@temobay.com"
              className="text-sm font-semibold text-navy transition hover:text-brand"
            >
              সাহায্য দরকার?
            </a>
          </div>

          {state.message && (
            <p className="flex items-start gap-2 rounded-2xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              {state.message}
            </p>
          )}

          <button
            type="submit"
            disabled={pending}
            className="group mt-1 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-brand text-sm font-bold text-navy shadow-[0_14px_30px_-14px_rgba(252,184,0,0.9)] transition hover:brightness-95 active:translate-y-px disabled:cursor-not-allowed disabled:opacity-70"
          >
            {pending ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                লগইন হচ্ছে...
              </>
            ) : (
              <>
                লগইন
                <ArrowRight className="size-4 transition group-hover:translate-x-0.5" />
              </>
            )}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-muted-foreground">
          অ্যাকাউন্ট নেই?{" "}
          <Link href="/register" className="font-semibold text-navy hover:text-brand hover:underline">
            রেজিস্টার করুন
          </Link>
        </p>

        <Link
          href="/products"
          className="mt-3 flex items-center justify-center gap-1.5 text-sm font-semibold text-navy transition hover:text-brand"
        >
          অতিথি হিসেবে ব্রাউজ করুন
          <ArrowRight className="size-4" />
        </Link>
      </div>
    </div>
  );
}
