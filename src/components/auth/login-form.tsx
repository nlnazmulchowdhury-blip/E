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
} from "lucide-react";
import { loginAction, type AuthState } from "@/lib/actions/auth";
import { authFieldClass, authFieldErrorClass, AuthShell } from "@/components/auth/auth-shell";
import { cn } from "@/lib/utils";

const REMEMBER_KEY = "temobay:login-email";

export function LoginForm({
  registered,
  callbackUrl,
}: {
  registered: boolean;
  callbackUrl?: string;
}) {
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
    <AuthShell>
      {registered && (
        <p className="mb-5 rounded-2xl bg-success-soft px-4 py-3 text-sm text-success-hover">
          রেজিস্ট্রেশন সফল হয়েছে! এখন লগইন করুন।
        </p>
      )}

      <form action={handleSubmit} className="space-y-4">
        {callbackUrl && (
          <input type="hidden" name="callbackUrl" value={callbackUrl} />
        )}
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
              className={cn(authFieldClass, "pr-4", emailError && authFieldErrorClass)}
            />
          </div>
          {emailError && <p className="mt-1.5 pl-4 text-xs text-destructive">{emailError}</p>}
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
              className={cn(authFieldClass, "pr-14", passwordError && authFieldErrorClass)}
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
          {passwordError && <p className="mt-1.5 pl-4 text-xs text-destructive">{passwordError}</p>}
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
    </AuthShell>
  );
}
