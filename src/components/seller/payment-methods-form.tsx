"use client";

import {
  useActionState,
  useEffect,
  useId,
  type CSSProperties,
  useRef,
  useState,
  useTransition,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import {
  sendPaymentOtp,
  updatePaymentMethods,
  verifyPaymentOtp,
  type SellerState,
} from "@/lib/actions/seller";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

type MethodKey = "BKASH" | "NAGAD" | "ROCKET" | "UPAY" | "BANK";
type MfsKey = Exclude<MethodKey, "BANK">;

const METHODS: {
  key: MethodKey;
  name: string;
  color: string;
  logo?: string;
  mark?: string;
}[] = [
  { key: "BKASH", name: "বিকাশ", color: "#E2136E", logo: "/logos/bkash.webp" },
  { key: "NAGAD", name: "নগদ", color: "#F6921E", logo: "/logos/nagad.svg" },
  { key: "ROCKET", name: "রকেট", color: "#8C3494", logo: "/logos/rocket.webp" },
  { key: "UPAY", name: "উপায়", color: "#0072BC", logo: "/logos/upay.webp" },
  { key: "BANK", name: "ব্যাংক", color: "#1A2B4A", mark: "Bank" },
];

const MFS_FIELD = {
  BKASH: { name: "bkashNumber", label: "বিকাশ নম্বর" },
  NAGAD: { name: "nagadNumber", label: "নগদ নম্বর" },
  ROCKET: { name: "rocketNumber", label: "রকেট নম্বর" },
  UPAY: { name: "upayNumber", label: "উপায় নম্বর" },
} as const;

const mobileRe = /^01[0-9]{9}$/;

// পেমেন্ট OTP-এর দৈর্ঘ্য (lib/payment-otp.ts এর PAYMENT_OTP_LENGTH এর সমান)
const OTP_LENGTH = 4;
// প্রতিটি মেথডে কতগুলো নম্বর সেভ রাখা যায় (lib/payment-otp.ts এর PAYMENT_HISTORY_LIMIT এর সমান)
const SAVED_SLOTS = 2;

// যাচাই সফল হলে দেখানো সবুজ ঢাল ব্যাজ — Lottie-র মতো পপ-ইন ও টিক আঁকা
function VerifiedBadge() {
  // প্রতিটি ইনস্ট্যান্সের আলাদা id — একই id চার জায়গায় থাকলে গ্রেডিয়েন্ট কাজ করে না
  const gradientId = `verified-shield-${useId().replace(/:/g, "")}`;
  return (
    <div className="relative mx-auto flex size-24 items-center justify-center">
      <span className="badge-glow absolute inset-2 rounded-full bg-emerald-400/35" />
      <svg
        viewBox="0 0 48 48"
        className="badge-shield relative size-20"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#34d970" />
            <stop offset="100%" stopColor="#00b894" />
          </linearGradient>
        </defs>
        <path
          d="M24 3.5 40 9.5v14.6c0 9.2-6.7 16.6-16 20.4-9.3-3.8-16-11.2-16-20.4V9.5L24 3.5Z"
          fill={`url(#${gradientId})`}
          stroke="#0ea472"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <path
          d="M15 24.5l6.5 6.5L33.5 17.5"
          fill="none"
          stroke="#ffffff"
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="badge-check"
        />
      </svg>
    </div>
  );
}

// যাচাই শেষ হওয়ার সাথে সাথে একবার দেখানো সাকসেস কার্ড — ২ সেকেন্ড পর নিজে নিজে মিলিয়ে যায়
const SPARKS = [
  { dx: "-42px", dy: "-26px" },
  { dx: "-12px", dy: "-44px" },
  { dx: "26px", dy: "-34px" },
  { dx: "44px", dy: "-2px" },
  { dx: "30px", dy: "30px" },
  { dx: "-34px", dy: "26px" },
];

function SuccessMoment({ number }: { number: string }) {
  return (
    <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center px-4">
      {/* ব্লার বাদ — blur অ্যানিমেশনে ফ্রেম আটকে যায়, তাই শুধু নরম অন্ধকার পর্দা */}
      <div className="success-veil absolute inset-0 bg-slate-950/40" />
              <div className="success-card relative flex w-full max-w-xs flex-col items-center rounded-2xl border bg-card px-6 py-7 shadow-xl">
        <div className="relative flex size-24 items-center justify-center">
          <span className="badge-ripple absolute inset-2 rounded-full border-2 border-emerald-400/60" />
          <span
            className="badge-ripple absolute inset-2 rounded-full border-2 border-emerald-400/40"
            style={{ animationDelay: "0.35s" }}
          />
          {SPARKS.map((spark) => (
            <span
              key={spark.dx + spark.dy}
              className="badge-spark absolute size-1.5 rounded-full bg-emerald-400"
              style={{ "--dx": spark.dx, "--dy": spark.dy } as CSSProperties}
            />
          ))}
          <VerifiedBadge />
        </div>
        <p className="success-text mt-4 text-base font-bold text-emerald-600">
          নম্বর যাচাই হয়েছে
        </p>
        <p className="success-text mt-1 text-sm text-muted-foreground">{number}</p>
      </div>
    </div>
  );
}

// নম্বর লিখে OTP পাঠানো ও ৪ ঘরের বক্সে কোড দিয়ে যাচাই করার ব্লক
function NumberVerifier({
  method,
  label,
  name,
  defaultValue,
  verifiedNumber,
  pick,
  onVerified,
  error,
}: {
  method: MfsKey;
  label: string;
  name: string;
  defaultValue: string;
  verifiedNumber?: string;
  // নিচের সেভ লিস্ট থেকে বাছাই করা নম্বর (token বদলালেই আবার বসে)
  pick?: { number: string; token: number };
  onVerified?: (number: string) => void;
  error?: string[];
}) {
  const [value, setValue] = useState(defaultValue);
  const [verifiedFor, setVerifiedFor] = useState<string | null>(verifiedNumber ?? null);
  const [stage, setStage] = useState<"idle" | "sent">("idle");
  const [digits, setDigits] = useState<string[]>(() => Array(OTP_LENGTH).fill(""));
  const [message, setMessage] = useState<string | null>(null);
  // ভুল কোড দিলে ঘরগুলো লাল হয়ে সতর্কবার্তা দেখায়
  const [wrong, setWrong] = useState(false);
  const [devCode, setDevCode] = useState<string | null>(null);
  // "নম্বর বদলান" চাপলে যাচাই করা অবস্থাতেও নম্বর বক্স ফিরে আসে
  const [editing, setEditing] = useState(false);
  // ঠিক এইমাত্র যাচাই হলে ২ সেকেন্ডের সাকসেস অ্যানিমেশন দেখানো হয়
  const [celebrate, setCelebrate] = useState(false);
  const [pending, startTransition] = useTransition();
  const boxes = useRef<Array<HTMLInputElement | null>>([]);
  const sentTo = useRef("");

  const isVerified = verifiedFor !== null && verifiedFor === value;
  const numberOk = mobileRe.test(value);
  // +880 বক্সের পরে দেখানোর জন্য শুরুর ০ বাদ দেওয়া হয়
  const displayed = value.startsWith("0") ? value.slice(1) : value;

  // পেজ স্ক্রল না করেই ফোকাস — নাহলে নম্বর বক্স লাফ দিয়ে উপরে সরে যায়
  function focusBox(index: number) {
    requestAnimationFrame(() => boxes.current[index]?.focus({ preventScroll: true }));
  }

  function send() {
    setMessage(null);
    setWrong(false);
    setDevCode(null);
    startTransition(async () => {
      const result = await sendPaymentOtp(method, value);
      setMessage(result.message ?? null);
      if (result.devCode) setDevCode(result.devCode);
      if (result.ok) {
        sentTo.current = value;
        setDigits(Array(OTP_LENGTH).fill(""));
        setEditing(false);
        setStage("sent");
        focusBox(0);
      }
    });
  }

  function verify(entered: string) {
    if (pending || entered.length !== OTP_LENGTH) return;
    setMessage(null);
    startTransition(async () => {
      const result = await verifyPaymentOtp(method, value, entered);
      if (result.ok) {
        setVerifiedFor(value);
        setStage("idle");
        setEditing(false);
        setCelebrate(true);
        setWrong(false);
        setDigits(Array(OTP_LENGTH).fill(""));
        setDevCode(null);
        // নতুন যাচাই করা নম্বরটি নিচের সেভ লিস্টের শুরুতে বসে
        onVerified?.(value);
      } else {
        setWrong(true);
        setMessage(result.message ?? "কোডটি সঠিক নয় — আবার চেষ্টা করুন");
        setDigits(Array(OTP_LENGTH).fill(""));
        focusBox(0);
      }
    });
  }

  function changeDigit(index: number, raw: string) {
    if (wrong) setWrong(false);
    const typed = raw.replace(/\D/g, "");
    const next = [...digits];
    if (typed.length > 1) {
      // পেস্ট করলে পরের ঘরগুলোও ভরে যাবে
      for (let i = 0; i < typed.length && index + i < OTP_LENGTH; i += 1) {
        next[index + i] = typed[i];
      }
    } else {
      next[index] = typed;
    }
    setDigits(next);
    const lastFilled = next.reduce((at, digit, i) => (digit !== "" ? i : at), index);
    focusBox(Math.min(lastFilled + 1, OTP_LENGTH - 1));
    // চার ঘর ভরে গেলেই নিজে নিজে যাচাই শুরু হবে
    if (next.every((digit) => digit !== "")) verify(next.join(""));
  }

  function onKeyDown(index: number, event: ReactKeyboardEvent<HTMLInputElement>) {
    if (event.key === "Backspace" && digits[index] === "" && index > 0) {
      const next = [...digits];
      next[index - 1] = "";
      setDigits(next);
      focusBox(index - 1);
    }
  }

  // অ্যানিমেশন শেষ হলে কার্ডটা সরিয়ে দেওয়া হয়
  useEffect(() => {
    if (!celebrate) return;
    // CSS-এ ঢোকা + অপেক্ষা + মিলিয়ে যাওয়া মিলে ২.৪s; তার একটু পরে সরানো হয়
    const timer = setTimeout(() => setCelebrate(false), 2450);
    return () => clearTimeout(timer);
  }, [celebrate]);

  // কোড পাঠানোর পর নম্বর বক্স লুকিয়ে শুধু OTP স্ক্রিন দেখানো হয়
  const showOtp = stage === "sent" && !isVerified;
  // যাচাই সফল হলে সবুজ ব্যাজ দেখানো হয়; নম্বর বদলাতে চাইলে আবার বক্স আসে
  const showVerified = isVerified && !editing;
  const hideNumber = showOtp || showVerified;

  // সেভ লিস্ট থেকে নম্বর বাছাই করলে সেটি নম্বর বক্সে বসে যায়
  function applySaved(number: string) {
    setWrong(false);
    setMessage(null);
    setDevCode(null);
    setDigits(Array(OTP_LENGTH).fill(""));
    setStage("idle");
    if (number) {
      setValue(number);
      setEditing(verifiedFor !== number);
    } else {
      // খালি স্লটে চাপলে শুধু নম্বর বক্স খুলে যায়
      setEditing(true);
    }
  }

  useEffect(() => {
    if (pick) applySaved(pick.number);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pick?.token]);

  function backToNumber() {
    setStage("idle");
    setEditing(true);
    setWrong(false);
    setDigits(Array(OTP_LENGTH).fill(""));
    setMessage(null);
    setDevCode(null);
  }

  return (
    <div>
      {celebrate && <SuccessMoment number={value} />}
      {/* ফর্মে আসল ১১ অঙ্কের নম্বর (০১…) যায়, স্ক্রিনে শুধু ১০ অঙ্ক দেখায় */}
      <input type="hidden" name={name} value={value} />

      <Label htmlFor={name} className={cn(hideNumber && "hidden")}>
        {label}
      </Label>
      {/* po.png-এর মতো এক বক্সে দেশের কোড + নম্বর */}
      <div
        className={cn(
          "mt-2 flex h-12 items-center gap-2 rounded-xl border-2 bg-card px-3 transition",
          "focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/30",
          numberOk ? "border-primary/60" : "border-primary/40",
          hideNumber && "hidden"
        )}
      >
        <span className="flex items-center gap-1.5 border-r border-border pr-3 text-sm font-semibold whitespace-nowrap">
          <span aria-hidden="true">🇧🇩</span> +880
        </span>
        <input
          id={name}
          value={displayed}
          onChange={(event) => {
            // ＋880-এর পরে দেশি নম্বরের শুরুর ০ বাদে ১০ অঙ্ক রাখা হয়
            const typed = event.target.value.replace(/\D/g, "").replace(/^0+/, "").slice(0, 10);
            setValue(typed ? `0${typed}` : "");
          }}
          placeholder="1XXXXXXXXX"
          inputMode="numeric"
          className="h-full flex-1 border-0 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
        />
      </div>
      <Button
        type="button"
        onClick={send}
        disabled={pending || !numberOk}
        className={cn("mt-3 w-full font-semibold", hideNumber && "hidden")}
      >
        কোড পাঠান
      </Button>

      {showVerified && (
        <div className="mx-auto mt-2 mb-4 flex max-w-sm flex-col items-center text-center">
          <VerifiedBadge key={value} />
          <p className="mt-3 text-base font-bold text-emerald-600">নম্বর যাচাই হয়েছে</p>
          <p className="mt-1 text-sm text-muted-foreground">{value}</p>
        </div>
      )}

      {showVerified && (
        <button
          type="button"
          onClick={backToNumber}
          className="mx-auto mt-3 block text-xs font-medium text-primary hover:underline"
        >
          ← নম্বর বদলান
        </button>
      )}

      {error && <p className="mt-1 text-xs text-destructive">{error[0]}</p>}

      {showOtp && (
        // OTP ফর্মটি সরাসরি প্যানেলের ওপর বসে — আলাদা বর্ডার বক্স নেই
        <div className="mx-auto mt-4 w-full max-w-sm text-center">
          <button
            type="button"
            onClick={backToNumber}
            disabled={pending}
            className="mb-3 flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            ← নম্বর বদলান
          </button>
          <p className="text-lg font-bold">OTP যাচাই</p>
          <p className="mt-1.5 text-xs text-muted-foreground">
            {sentTo.current} নম্বরে পাঠানো {OTP_LENGTH} সংখ্যার কোডটি দিন
          </p>

          <div className="mt-5 flex justify-center gap-3">
            {digits.map((digit, index) => (
              <input
                key={index}
                ref={(element) => {
                  boxes.current[index] = element;
                }}
                value={digit}
                onChange={(event) => {
                  // OTP লেখা ফর্মের auto-save চালু করবে না — নাহলে পেজ রিফ্রেশ হয়ে কার্ড বন্ধ হয়ে যায়
                  event.stopPropagation();
                  changeDigit(index, event.target.value);
                }}
                onKeyDown={(event) => onKeyDown(index, event)}
                inputMode="numeric"
                autoComplete="one-time-code"
                aria-label={`${index + 1} নম্বর ঘর`}
                disabled={pending}
                className={cn(
                  "size-14 rounded-xl border-2 bg-card text-center text-2xl font-bold outline-none",
                  wrong
                    ? "border-destructive text-destructive focus:border-destructive focus:ring-2 focus:ring-destructive/30"
                    : cn(
                        "text-primary focus:border-primary focus:ring-2 focus:ring-primary/30",
                        digit !== "" ? "border-primary" : "border-primary/40"
                      )
                )}
              />
            ))}
          </div>

          {pending && (
            <p className="mt-3 text-xs text-muted-foreground">যাচাই হচ্ছে…</p>
          )}

          {/* কোড পাননি বা মেয়াদ শেষ হলে আবার পাঠানোর বাটন */}
          <Button
            type="button"
            onClick={send}
            disabled={pending}
            className="mt-5 w-full font-semibold"
          >
            আবার পাঠান
          </Button>
        </div>
      )}

      {message && (
        <p
          className={cn(
            "mx-auto mt-2 max-w-sm text-xs",
            wrong ? "font-medium text-destructive" : "text-muted-foreground"
          )}
        >
          {wrong ? `⚠ ${message}` : message}
        </p>
      )}
      {devCode && (
        <p className="mx-auto mt-1 max-w-sm text-xs font-medium text-navy">
          ডেভ কোড: {devCode}
        </p>
      )}
    </div>
  );
}

export function PaymentMethodsForm({
  methods,
  verified,
  savedNumbers,
}: {
  methods: {
    bkashNumber: string | null;
    nagadNumber: string | null;
    rocketNumber: string | null;
    upayNumber: string | null;
    bankName: string | null;
    bankAccountName: string | null;
    bankAccountNo: string | null;
  };
  verified: Partial<Record<MfsKey, string>>;
  savedNumbers?: Partial<Record<MfsKey, string[]>>;
}) {
  const [state, formAction] = useActionState<SellerState, FormData>(
    updatePaymentMethods,
    {}
  );

  const saved: Record<MethodKey, boolean> = {
    BKASH: Boolean(methods.bkashNumber),
    NAGAD: Boolean(methods.nagadNumber),
    ROCKET: Boolean(methods.rocketNumber),
    UPAY: Boolean(methods.upayNumber),
    BANK: Boolean(methods.bankName || methods.bankAccountNo),
  };

  const firstSaved = METHODS.find((m) => saved[m.key])?.key ?? "BKASH";
  const [active, setActive] = useState<MethodKey>(firstSaved);

  // প্যানেলের নিচে মেথডভিত্তিক সেভ করা নম্বরের তালিকা
  const [history, setHistory] = useState<Record<MfsKey, string[]>>(() => {
    const init = { BKASH: [], NAGAD: [], ROCKET: [], UPAY: [] } as Record<MfsKey, string[]>;
    for (const key of ["BKASH", "NAGAD", "ROCKET", "UPAY"] as const) {
      const list = savedNumbers?.[key] ?? [];
      const own = methods[`${key.toLowerCase()}Number` as "bkashNumber"] ?? "";
      const withOwn = mobileRe.test(own) && !list.includes(own) ? [own, ...list] : list;
      init[key] = withOwn.slice(0, SAVED_SLOTS);
    }
    return init;
  });
  // যাচাই করা নম্বর — নতুন যাচাই হলে সাথে সাথে আপডেট হয়
  const [verifiedNow, setVerifiedNow] = useState<Partial<Record<MfsKey, string>>>(verified);
  // লিস্টে ট্যাপ করলে কোন মেথডের ঘরে কোন নম্বর বসবে
  const [picked, setPicked] = useState<{ key: MfsKey; number: string; token: number } | null>(null);

  function rememberNumber(key: MfsKey, number: string) {
    setVerifiedNow((previous) => ({ ...previous, [key]: number }));
    setHistory((previous) => ({
      ...previous,
      [key]: [number, ...(previous[key] ?? []).filter((item) => item !== number)].slice(0, SAVED_SLOTS),
    }));
  }

  const activeHistory = active === "BANK" ? [] : (history[active] ?? []);

  // সেভ বা রিফ্রেশের পরেও আগে বাছাই করা মেথডটাই খোলা থাকে
  useEffect(() => {
    const stored = sessionStorage.getItem("seller.payment.active");
    if (stored && METHODS.some((m) => m.key === stored)) setActive(stored as MethodKey);
  }, []);

  function pick(key: MethodKey) {
    setActive(key);
    sessionStorage.setItem("seller.payment.active", key);
  }

  // সেভ বাটন নেই — বদল হলে নিজে নিজে ফর্ম সাবমিট হয়
  const formRef = useRef<HTMLFormElement>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function scheduleSave(delay = 1200) {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => formRef.current?.requestSubmit(), delay);
  }

  useEffect(() => {
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, []);

  return (
    <form
      ref={formRef}
      action={formAction}
      onChange={() => scheduleSave()}
      className="space-y-6"
    >
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {METHODS.map((m) => (
          <button
            key={m.key}
            type="button"
            onClick={() => pick(m.key)}
            aria-pressed={active === m.key}
            className={cn(
              "relative flex flex-col items-center gap-2 rounded-xl border bg-card p-3 transition",
              active === m.key
                ? "border-navy ring-2 ring-navy/30"
                : "hover:border-muted-foreground/40"
            )}
          >
            {m.logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={m.logo}
                alt={m.name}
                className="h-14 w-full rounded-lg object-contain"
              />
            ) : (
              <span
                className="flex h-14 w-full items-center justify-center gap-1.5 rounded-lg px-2 text-base font-bold text-white"
                style={{ backgroundColor: m.color }}
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={1.8}
                  className="size-5"
                  aria-hidden="true"
                >
                  <path d="M3 10 12 4l9 6" />
                  <path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8" />
                  <path d="M3 21h18" />
                </svg>
                {m.mark}
              </span>
            )}
            <span className="text-xs font-medium">{m.name}</span>
            {saved[m.key] && (
              <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-emerald-500" />
            )}
          </button>
        ))}
      </div>

      <div className="rounded-xl border bg-card p-5 space-y-4">
        <p className="text-sm font-semibold">
          {METHODS.find((m) => m.key === active)?.name} তথ্য
        </p>

        {(["BKASH", "NAGAD", "ROCKET", "UPAY"] as const).map((key) => (
          <div key={key} className={cn("space-y-4", active !== key && "hidden")}>
            <NumberVerifier
              method={key}
              label={MFS_FIELD[key].label}
              name={MFS_FIELD[key].name}
              defaultValue={methods[`${key.toLowerCase()}Number` as "bkashNumber"] ?? ""}
              verifiedNumber={verifiedNow[key]}
              pick={picked?.key === key ? picked : undefined}
              onVerified={(number) => {
                rememberNumber(key, number);
                scheduleSave(400);
              }}
              error={state.errors?.[MFS_FIELD[key].name]}
            />
          </div>
        ))}

        <div className={cn("grid gap-4 sm:grid-cols-2", active !== "BANK" && "hidden")}>
          <div>
            <Label htmlFor="bankName">ব্যাংকের নাম</Label>
            <Input id="bankName" name="bankName" defaultValue={methods.bankName ?? ""} />
          </div>
          <div>
            <Label htmlFor="bankAccountName">অ্যাকাউন্টধারীর নাম</Label>
            <Input id="bankAccountName" name="bankAccountName" defaultValue={methods.bankAccountName ?? ""} />
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="bankAccountNo">অ্যাকাউন্ট নম্বর</Label>
            <Input id="bankAccountNo" name="bankAccountNo" defaultValue={methods.bankAccountNo ?? ""} />
          </div>
        </div>
      </div>

      {/* প্যানেলের নিচের খালি জায়গায় সেভ করা নম্বরের তালিকা */}
      {activeHistory.length > 0 && (
        <div className="rounded-xl border bg-card p-5">
          <p className="text-sm font-semibold">সেভ করা নম্বর</p>
          <p className="mt-1 text-xs text-muted-foreground">
            প্রতিটি অপশনে দুইটি নম্বর রাখা যায়। ট্যাপ করলে নম্বরটি ওপরের ঘরে বসে যায়।
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {Array.from({ length: SAVED_SLOTS }).map((_, slot) => {
              const number = activeHistory[slot];
              if (!number) {
                return (
                  <button
                    key={`empty-${slot}`}
                    type="button"
                    onClick={() =>
                      setPicked({ key: active as MfsKey, number: "", token: Date.now() })
                    }
                    className="flex items-center gap-1.5 rounded-full border border-dashed border-border px-3 py-1.5 text-xs font-medium text-muted-foreground transition hover:border-primary/60 hover:text-foreground"
                  >
                    + আরেকটি নম্বর
                  </button>
                );
              }
              const isVerified = verifiedNow[active as MfsKey] === number;
              return (
                <button
                  key={number}
                  type="button"
                  onClick={() => setPicked({ key: active as MfsKey, number, token: Date.now() })}
                  className={cn(
                    "flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition",
                    isVerified
                      ? "border-emerald-500/40 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                      : "border-border bg-card text-foreground hover:border-primary/60"
                  )}
                >
                  {isVerified && (
                    <span aria-hidden="true" className="text-emerald-600">
                      ✓
                    </span>
                  )}
                  {number}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {state.message && !state.errors && (
        <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{state.message}</p>
      )}
    </form>
  );
}
