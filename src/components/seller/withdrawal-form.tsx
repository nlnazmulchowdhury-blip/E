"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { AlertCircle, ArrowRight, Check, ChevronDown, Send } from "lucide-react";
import { requestWithdrawal, type SellerState } from "@/lib/actions/seller";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatBDT } from "@/lib/format";
import { cn } from "cn";

const QUICK_AMOUNTS = [1000, 2000, 5000, 10000];

type Option = { value: string; label: string };
type MobileMethod = "BKASH" | "NAGAD" | "ROCKET" | "UPAY";

/** কার্ডের ভেতর মিলিয়ে নিজের ড্রপডাউন — সাইটের primary রঙের সাথে */
function SelectMenu({
  id,
  name,
  value,
  onChange,
  options,
  placeholder,
}: {
  id: string;
  name: string;
  value: string;
  onChange: (value: string) => void;
  options: Option[];
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const current = options.find((option) => option.value === value);

  return (
    <div ref={ref} className="relative">
      <input type="hidden" name={name} value={value} />
      <button
        type="button"
        id={id}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="mt-1.5 flex h-9 w-full items-center justify-between gap-2 rounded-md border border-input bg-background px-3 text-sm text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/25"
      >
        <span className={cn("truncate", !current && "text-muted-foreground")}>
          {current?.label ?? placeholder}
        </span>
        <ChevronDown
          className={cn("size-4 shrink-0 text-muted-foreground transition", open && "rotate-180")}
        />
      </button>

      {open && (
        <ul
          role="listbox"
          className="absolute z-20 mt-1 max-h-56 w-full overflow-auto rounded-lg border bg-card py-1 shadow-lg"
        >
          {options.map((option) => {
            const active = option.value === value;
            return (
              <li key={option.value}>
                <button
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => {
                    onChange(option.value);
                    setOpen(false);
                  }}
                  className={cn(
                    "flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm transition",
                    active
                      ? "bg-primary-soft font-medium text-foreground"
                      : "text-foreground/80 hover:bg-muted"
                  )}
                >
                  <span className="truncate">{option.label}</span>
                  {active && <Check className="size-3.5 shrink-0 text-primary-hover" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function WithdrawalForm({
  balance,
  numbers,
  bkashNumber,
  nagadNumber,
  rocketNumber,
  upayNumber,
  bankName,
  bankAccountNo,
}: {
  balance: number;
  numbers?: Partial<Record<MobileMethod, string[]>>;
  bkashNumber?: string | null;
  nagadNumber?: string | null;
  rocketNumber?: string | null;
  upayNumber?: string | null;
  bankName?: string | null;
  bankAccountNo?: string | null;
}) {
  const t = useTranslations("SellerWithdraw");
  const tMethod = useTranslations("PaymentMethodName");
  const [state, formAction, pending] = useActionState<SellerState, FormData>(
    requestWithdrawal,
    {}
  );
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("");
  const [account, setAccount] = useState("");

  const mobileMethods = [
    { value: "BKASH", label: tMethod("BKASH"), number: bkashNumber },
    { value: "NAGAD", label: tMethod("NAGAD"), number: nagadNumber },
    { value: "ROCKET", label: tMethod("ROCKET"), number: rocketNumber },
    { value: "UPAY", label: tMethod("UPAY"), number: upayNumber },
  ];

  const methodOptions: Option[] = [
    ...mobileMethods.map((item) => ({ value: item.value, label: item.label })),
    { value: "BANK", label: t("bankTransfer") },
  ];

  const selected = mobileMethods.find((item) => item.value === method);
  const methodName = method === "BANK" ? tMethod("BANK") : (selected?.label ?? "");

  // পদ্ধতির সব সেভ করা নম্বর — একাধিক থাকলে যেকোনোটি বাছাই করা যায়
  const savedList = selected ? (numbers?.[selected.value as MobileMethod] ?? []) : [];
  const numberOptions: Option[] = savedList.map((item) => ({ value: item, label: item }));
  const chosenAccount = numberOptions.some((item) => item.value === account)
    ? account
    : (numberOptions[0]?.value ?? "");
  const bankAccount =
    method === "BANK" && bankAccountNo
      ? `${bankName ?? tMethod("BANK")} — ${bankAccountNo}`
      : null;

  return (
    <form action={formAction} className="space-y-4">
      <div>
        <Label htmlFor="amount" className="text-xs font-medium text-foreground">
          {t("amount")} <span className="text-destructive">*</span>
        </Label>
        <Input
          id="amount"
          name="amount"
          type="number"
          min="100"
          max={balance}
          step="1"
          placeholder={t("amountPlaceholder")}
          value={amount}
          onChange={(event) => setAmount(event.target.value)}
          className="mt-1.5"
        />
        {state.errors?.amount && (
          <p className="mt-1 text-xs text-danger">{state.errors.amount[0]}</p>
        )}
        <div className="mt-2 grid grid-cols-4 gap-2">
          {QUICK_AMOUNTS.map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setAmount(String(value))}
              disabled={value > balance}
              className={cn(
                "whitespace-nowrap rounded-lg border px-1 py-1.5 text-[11px] font-medium transition disabled:cursor-not-allowed disabled:opacity-40",
                amount === String(value)
                  ? "border-primary bg-primary-soft font-semibold text-foreground"
                  : "border-input bg-background text-muted-foreground hover:border-primary/60 hover:text-foreground"
              )}
            >
              {formatBDT(value).replace("৳", "৳\u2009")}
            </button>
          ))}
        </div>
      </div>

      <div>
        <Label htmlFor="method" className="text-xs font-medium text-foreground">
          {t("selectMethod")} <span className="text-destructive">*</span>
        </Label>
        <SelectMenu
          id="method"
          name="method"
          value={method}
          onChange={(value) => {
            setMethod(value);
            setAccount("");
          }}
          options={methodOptions}
          placeholder={t("selectPlaceholder")}
        />
        {state.errors?.method && (
          <p className="mt-1 text-xs text-danger">{state.errors.method[0]}</p>
        )}
      </div>

      {method && (
        <div>
          <Label className="text-xs font-medium text-foreground">
            {t("number")} <span className="text-destructive">*</span>
          </Label>
          {bankAccount ? (
            <div className="mt-1.5 flex h-9 items-center justify-between gap-2 rounded-md border border-input bg-muted/40 px-3 text-sm">
              <span className="truncate text-foreground">{bankAccount}</span>
              <Check className="size-3.5 shrink-0 text-primary-hover" />
            </div>
          ) : numberOptions.length > 0 ? (
            <SelectMenu
              id="account"
              name="account"
              value={chosenAccount}
              onChange={setAccount}
              options={numberOptions}
              placeholder={t("selectPlaceholder")}
            />
          ) : (
            <div className="mt-1.5 flex items-start gap-2.5 rounded-lg border border-primary/40 bg-primary-soft p-3">
              <AlertCircle className="mt-0.5 size-4 shrink-0 text-primary-hover" />
              <div className="min-w-0 text-xs">
                <p className="font-semibold text-foreground">
                  {method === "BANK"
                    ? t("noBankInfo")
                    : t("noNumber", { method: methodName })}
                </p>
                <Link
                  href="/seller/payment-methods"
                  className="mt-1 inline-flex items-center gap-1 font-semibold text-primary-hover hover:underline"
                >
                  {t("addInPayment")}
                  <ArrowRight className="size-3" />
                </Link>
              </div>
            </div>
          )}
          {(bankAccount || numberOptions.length > 0) && (
            <Link
              href="/seller/payment-methods"
              className="mt-1 inline-block text-[11px] font-medium text-primary-hover hover:underline"
            >
              {t("changeNumber")}
            </Link>
          )}
        </div>
      )}

      <Button
        type="submit"
        disabled={pending || balance <= 0}
        className="w-full bg-primary font-semibold text-primary-foreground hover:bg-primary-hover disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100"
      >
        <Send className="size-4" />
        {pending ? t("submitting") : t("submit")}
      </Button>

      {state.message && !state.errors && (
        <p className="rounded-lg bg-success-soft p-3 text-xs text-success-hover">
          {state.message}
        </p>
      )}
      {balance <= 0 && (
        <p className="text-center text-[11px] text-muted-foreground">{t("noBalance")}</p>
      )}
    </form>
  );
}
