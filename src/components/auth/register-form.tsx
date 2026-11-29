"use client";

import { useEffect, useState, useTransition, useActionState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  MailCheck,
  Phone,
  User,
} from "lucide-react";
import {
  requestRegistrationOtp,
  resendRegistrationOtp,
  verifyRegistrationOtp,
  type AuthState,
} from "@/lib/actions/auth";
import { authFieldClass, authFieldErrorClass, AuthShell } from "@/components/auth/auth-shell";
import { cn } from "@/lib/utils";

const iconClass =
  "pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-muted-foreground";

const submitClass =
  "group flex h-12 w-full items-center justify-center gap-2 rounded-full bg-brand text-sm font-bold text-navy shadow-[0_14px_30px_-14px_rgba(252,184,0,0.9)] transition hover:brightness-95 active:translate-y-px disabled:cursor-not-allowed disabled:opacity-70";

function EyeButton({
  shown,
  onToggle,
  label,
}: {
  shown: boolean;
  onToggle: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={label}
      className="absolute right-1.5 top-1/2 flex size-9 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-navy"
    >
      {shown ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
    </button>
  );
}

export function RegisterForm() {
  const [requestState, requestAction, requesting] = useActionState<AuthState, FormData>(
    requestRegistrationOtp,
    {}
  );
  const [verifyState, verifyAction, verifying] = useActionState<AuthState, FormData>(
    verifyRegistrationOtp,
    {}
  );

  const [values, setValues] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [editing, setEditing] = useState(false);
  const [code, setCode] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [resendNotice, setResendNotice] = useState<string | null>(null);
  const [devCode, setDevCode] = useState<string | undefined>(undefined);
  const [resending, startResend] = useTransition();

  const bind = (key: keyof typeof values) => ({
    value: values[key],
    onChange: (event: React.ChangeEvent<HTMLInputElement>) =>
      setValues((current) => ({ ...current, [key]: event.target.value })),
  });

  const sentEmail = requestState.email ?? values.email;
  const onVerifyStep = Boolean(requestState.step === "verify" && !editing);

  // নতুন কোড পাঠালে আবার কাউন্টডাউন শুরু
  useEffect(() => {
    if (requestState.step !== "verify") return;
    setCooldown(requestState.cooldownSeconds ?? 0);
    setDevCode(requestState.devCode);
    setCode("");
    setResendNotice(null);
  }, [requestState]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  function handleResend() {
    startResend(async () => {
      const result = await resendRegistrationOtp(sentEmail);
      setResendNotice(result.message ?? null);
      if (result.devCode) setDevCode(result.devCode);
      setCooldown(result.cooldownSeconds ?? 0);
      if (!result.cooldownSeconds && !result.devCode) setEditing(true);
    });
  }

  if (onVerifyStep) {
    const errors = verifyState.errors;

    return (
      <AuthShell>
        <form action={verifyAction} className="space-y-4">
          <input type="hidden" name="email" value={sentEmail} />

          <div className="flex flex-col items-center gap-2 rounded-2xl bg-muted/50 px-4 py-4 text-center">
            <span className="flex size-11 items-center justify-center rounded-full bg-brand/15 text-navy">
              <MailCheck className="size-5" />
            </span>
            <p className="text-sm text-muted-foreground">ভেরিফিকেশন কোড পাঠানো হয়েছে</p>
            <p className="text-sm font-semibold break-all text-navy">{sentEmail}</p>
          </div>

          {requestState.message && (
            <p className="text-center text-xs text-muted-foreground">{requestState.message}</p>
          )}

          {devCode && (
            <p className="rounded-2xl bg-amber-50 px-4 py-3 text-center text-sm text-amber-800">
              ইমেইল সার্ভিস চালু হয়নি — কোড: <span className="font-bold tracking-[0.3em]">{devCode}</span>
            </p>
          )}

          <div>
            <label htmlFor="code" className="sr-only">
              ভেরিফিকেশন কোড
            </label>
            <input
              id="code"
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              required
              placeholder="৬ সংখ্যার কোড"
              value={code}
              onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
              aria-invalid={errors?.code || verifyState.message ? true : undefined}
              className={cn(
                authFieldClass,
                "pl-0 text-center text-lg font-semibold tracking-[0.5em] placeholder:text-sm placeholder:font-normal placeholder:tracking-normal",
                (errors?.code || verifyState.message) && authFieldErrorClass
              )}
            />
          </div>

          {verifyState.message && (
            <p className="flex items-start gap-2 rounded-2xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              {verifyState.message}
            </p>
          )}

          <button type="submit" disabled={verifying || code.length !== 6} className={submitClass}>
            {verifying ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                যাচাই হচ্ছে...
              </>
            ) : (
              <>
                কোড যাচাই করে রেজিস্টার
                <ArrowRight className="size-4 transition group-hover:translate-x-0.5" />
              </>
            )}
          </button>

          <div className="flex items-center justify-between gap-2 pt-1 text-sm">
            <button
              type="button"
              onClick={() => {
                setEditing(true);
                setResendNotice(null);
                setDevCode(undefined);
              }}
              className="inline-flex items-center gap-1 font-semibold text-navy transition hover:text-brand"
            >
              <ArrowLeft className="size-4" />
              তথ্য বদলান
            </button>
            <button
              type="button"
              onClick={handleResend}
              disabled={cooldown > 0 || resending}
              className="font-semibold text-navy transition hover:text-brand disabled:cursor-not-allowed disabled:text-muted-foreground"
            >
              {cooldown > 0
                ? `আবার পাঠান (${cooldown}s)`
                : resending
                  ? "পাঠানো হচ্ছে..."
                  : "কোড আবার পাঠান"}
            </button>
          </div>

          {resendNotice && (
            <p className="text-center text-xs text-muted-foreground">{resendNotice}</p>
          )}
        </form>

        <p className="mt-6 text-center text-sm text-muted-foreground">
          আগে থেকেই অ্যাকাউন্ট আছে?{" "}
          <Link href="/login" className="font-semibold text-navy hover:text-brand hover:underline">
            লগইন করুন
          </Link>
        </p>
      </AuthShell>
    );
  }

  const errors = requestState.errors;

  return (
    <AuthShell>
      <form action={requestAction} className="space-y-4">
        <div>
          <label htmlFor="name" className="sr-only">
            পুরো নাম
          </label>
          <div className="relative">
            <User className={iconClass} />
            <input
              id="name"
              name="name"
              required
              autoComplete="name"
              placeholder="পুরো নাম"
              {...bind("name")}
              aria-invalid={errors?.name ? true : undefined}
              className={cn(authFieldClass, "pr-4", errors?.name && authFieldErrorClass)}
            />
          </div>
          {errors?.name && <p className="mt-1.5 pl-4 text-xs text-destructive">{errors.name[0]}</p>}
        </div>

        <div>
          <label htmlFor="email" className="sr-only">
            ইমেইল
          </label>
          <div className="relative">
            <Mail className={iconClass} />
            <input
              id="email"
              name="email"
              type="email"
              required
              autoComplete="email"
              placeholder="ইমেইল"
              {...bind("email")}
              aria-invalid={errors?.email ? true : undefined}
              className={cn(authFieldClass, "pr-4", errors?.email && authFieldErrorClass)}
            />
          </div>
          {errors?.email && (
            <p className="mt-1.5 pl-4 text-xs text-destructive">{errors.email[0]}</p>
          )}
        </div>

        <div>
          <label htmlFor="phone" className="sr-only">
            মোবাইল নম্বর (ঐচ্ছিক)
          </label>
          <div className="relative">
            <Phone className={iconClass} />
            <input
              id="phone"
              name="phone"
              type="tel"
              inputMode="numeric"
              autoComplete="tel"
              placeholder="মোবাইল নম্বর (ঐচ্ছিক)"
              {...bind("phone")}
              aria-invalid={errors?.phone ? true : undefined}
              className={cn(authFieldClass, "pr-4", errors?.phone && authFieldErrorClass)}
            />
          </div>
          {errors?.phone && (
            <p className="mt-1.5 pl-4 text-xs text-destructive">{errors.phone[0]}</p>
          )}
        </div>

        <div>
          <label htmlFor="password" className="sr-only">
            পাসওয়ার্ড
          </label>
          <div className="relative">
            <Lock className={iconClass} />
            <input
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              required
              autoComplete="new-password"
              placeholder="পাসওয়ার্ড"
              {...bind("password")}
              aria-invalid={errors?.password ? true : undefined}
              className={cn(authFieldClass, "pr-14", errors?.password && authFieldErrorClass)}
            />
            <EyeButton
              shown={showPassword}
              onToggle={() => setShowPassword((value) => !value)}
              label={showPassword ? "পাসওয়ার্ড লুকান" : "পাসওয়ার্ড দেখান"}
            />
          </div>
          {errors?.password && (
            <p className="mt-1.5 pl-4 text-xs text-destructive">{errors.password[0]}</p>
          )}
        </div>

        <div>
          <label htmlFor="confirmPassword" className="sr-only">
            পাসওয়ার্ড নিশ্চিত করুন
          </label>
          <div className="relative">
            <Lock className={iconClass} />
            <input
              id="confirmPassword"
              name="confirmPassword"
              type={showConfirm ? "text" : "password"}
              required
              autoComplete="new-password"
              placeholder="পাসওয়ার্ড আবার লিখুন"
              {...bind("confirmPassword")}
              aria-invalid={errors?.confirmPassword ? true : undefined}
              className={cn(authFieldClass, "pr-14", errors?.confirmPassword && authFieldErrorClass)}
            />
            <EyeButton
              shown={showConfirm}
              onToggle={() => setShowConfirm((value) => !value)}
              label={showConfirm ? "পাসওয়ার্ড লুকান" : "পাসওয়ার্ড দেখান"}
            />
          </div>
          {errors?.confirmPassword && (
            <p className="mt-1.5 pl-4 text-xs text-destructive">{errors.confirmPassword[0]}</p>
          )}
        </div>

        {requestState.message && (
          <p className="flex items-start gap-2 rounded-2xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            {requestState.message}
          </p>
        )}

        <button type="submit" disabled={requesting} className={submitClass}>
          {requesting ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              কোড পাঠানো হচ্ছে...
            </>
          ) : (
            <>
              কোড পাঠান
              <ArrowRight className="size-4 transition group-hover:translate-x-0.5" />
            </>
          )}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        আগে থেকেই অ্যাকাউন্ট আছে?{" "}
        <Link href="/login" className="font-semibold text-navy hover:text-brand hover:underline">
          লগইন করুন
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
