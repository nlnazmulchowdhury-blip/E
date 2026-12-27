"use client";

import { useActionState, useState } from "react";
import { Loader2, Upload, X } from "lucide-react";
import { savePaymentSetup, type AdminState } from "@/lib/actions/admin";
import { uploadImageFile } from "@/lib/upload-image";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export type PaymentSetupDefaults = {
  bkashNumber: string;
  nagadNumber: string;
  rocketNumber: string;
  upayNumber: string;
  bankName: string;
  bankAccountName: string;
  bankAccountNo: string;
  epsMerchantId: string;
  epsStoreId: string;
  epsUsername: string;
  epsPassword: string;
  epsHashKey: string;
  epsBaseUrl: string;
  epsLogo: string;
  codLogo: string;
  bkashLogo: string;
  nagadLogo: string;
};

type LogoField = "epsLogo" | "codLogo" | "bkashLogo" | "nagadLogo";

const LOGO_FIELDS: { name: LogoField; label: string }[] = [
  { name: "epsLogo", label: "EPS" },
  { name: "codLogo", label: "ক্যাশ অন ডেলিভারি" },
  { name: "bkashLogo", label: "বিকাশ" },
  { name: "nagadLogo", label: "নগদ" },
];

export function PaymentSetupForm({ defaults }: { defaults: PaymentSetupDefaults }) {
  const [state, formAction, pending] = useActionState<AdminState, FormData>(
    savePaymentSetup,
    {}
  );
  const [logos, setLogos] = useState<Record<LogoField, string>>({
    epsLogo: defaults.epsLogo,
    codLogo: defaults.codLogo,
    bkashLogo: defaults.bkashLogo,
    nagadLogo: defaults.nagadLogo,
  });
  const [uploading, setUploading] = useState<LogoField | null>(null);
  const [logoError, setLogoError] = useState<string | null>(null);

  function pickLogo(field: LogoField) {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/jpeg,image/png,image/webp,image/gif";
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      setUploading(field);
      setLogoError(null);
      try {
        const url = await uploadImageFile(file, undefined, "payments");
        setLogos((prev) => ({ ...prev, [field]: url }));
      } catch (e) {
        setLogoError(e instanceof Error ? e.message : "লোগো আপলোড ব্যর্থ হয়েছে");
      } finally {
        setUploading(null);
      }
    };
    input.click();
  }

  return (
    <form action={formAction} className="space-y-5">
      <div className="rounded-xl border bg-card p-4">
        <p className="mb-3 text-sm font-semibold">মোবাইল ব্যাংকিং</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="bkashNumber">বিকাশ নম্বর</Label>
            <Input id="bkashNumber" name="bkashNumber" defaultValue={defaults.bkashNumber} placeholder="01700000000" />
            {state.errors?.bkashNumber && (
              <p className="mt-1 text-xs text-destructive">{state.errors.bkashNumber[0]}</p>
            )}
          </div>
          <div>
            <Label htmlFor="nagadNumber">নগদ নম্বর</Label>
            <Input id="nagadNumber" name="nagadNumber" defaultValue={defaults.nagadNumber} placeholder="01700000000" />
            {state.errors?.nagadNumber && (
              <p className="mt-1 text-xs text-destructive">{state.errors.nagadNumber[0]}</p>
            )}
          </div>
          <div>
            <Label htmlFor="rocketNumber">রকেট নম্বর</Label>
            <Input id="rocketNumber" name="rocketNumber" defaultValue={defaults.rocketNumber} placeholder="01700000000" />
            {state.errors?.rocketNumber && (
              <p className="mt-1 text-xs text-destructive">{state.errors.rocketNumber[0]}</p>
            )}
          </div>
          <div>
            <Label htmlFor="upayNumber">উপায় নম্বর</Label>
            <Input id="upayNumber" name="upayNumber" defaultValue={defaults.upayNumber} placeholder="01700000000" />
            {state.errors?.upayNumber && (
              <p className="mt-1 text-xs text-destructive">{state.errors.upayNumber[0]}</p>
            )}
          </div>
        </div>
      </div>

      <div className="rounded-xl border bg-card p-4">
        <p className="mb-3 text-sm font-semibold">ব্যাংক বিবরণ</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="bankName">ব্যাংকের নাম</Label>
            <Input id="bankName" name="bankName" defaultValue={defaults.bankName} />
            {state.errors?.bankName && (
              <p className="mt-1 text-xs text-destructive">{state.errors.bankName[0]}</p>
            )}
          </div>
          <div>
            <Label htmlFor="bankAccountName">অ্যাকাউন্টধারীর নাম</Label>
            <Input id="bankAccountName" name="bankAccountName" defaultValue={defaults.bankAccountName} />
            {state.errors?.bankAccountName && (
              <p className="mt-1 text-xs text-destructive">{state.errors.bankAccountName[0]}</p>
            )}
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="bankAccountNo">অ্যাকাউন্ট নম্বর</Label>
            <Input id="bankAccountNo" name="bankAccountNo" defaultValue={defaults.bankAccountNo} />
            {state.errors?.bankAccountNo && (
              <p className="mt-1 text-xs text-destructive">{state.errors.bankAccountNo[0]}</p>
            )}
          </div>
        </div>
      </div>

      <div className="rounded-xl border bg-card p-4">
        <p className="mb-3 text-sm font-semibold">EPS গেটওয়ে</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="epsMerchantId">Merchant ID</Label>
            <Input id="epsMerchantId" name="epsMerchantId" defaultValue={defaults.epsMerchantId} />
            {state.errors?.epsMerchantId && (
              <p className="mt-1 text-xs text-destructive">{state.errors.epsMerchantId[0]}</p>
            )}
          </div>
          <div>
            <Label htmlFor="epsStoreId">Store ID</Label>
            <Input id="epsStoreId" name="epsStoreId" defaultValue={defaults.epsStoreId} />
            {state.errors?.epsStoreId && (
              <p className="mt-1 text-xs text-destructive">{state.errors.epsStoreId[0]}</p>
            )}
          </div>
          <div>
            <Label htmlFor="epsUsername">Username</Label>
            <Input id="epsUsername" name="epsUsername" autoComplete="off" defaultValue={defaults.epsUsername} />
            {state.errors?.epsUsername && (
              <p className="mt-1 text-xs text-destructive">{state.errors.epsUsername[0]}</p>
            )}
          </div>
          <div>
            <Label htmlFor="epsPassword">Password</Label>
            <Input id="epsPassword" name="epsPassword" type="password" autoComplete="new-password" defaultValue={defaults.epsPassword} />
            {state.errors?.epsPassword && (
              <p className="mt-1 text-xs text-destructive">{state.errors.epsPassword[0]}</p>
            )}
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="epsHashKey">Hash Key</Label>
            <Input id="epsHashKey" name="epsHashKey" autoComplete="off" defaultValue={defaults.epsHashKey} />
            {state.errors?.epsHashKey && (
              <p className="mt-1 text-xs text-destructive">{state.errors.epsHashKey[0]}</p>
            )}
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="epsBaseUrl">Base URL</Label>
            <Input id="epsBaseUrl" name="epsBaseUrl" defaultValue={defaults.epsBaseUrl} placeholder="https://sandboxpgapi.eps.com.bd" />
            {state.errors?.epsBaseUrl && (
              <p className="mt-1 text-xs text-destructive">{state.errors.epsBaseUrl[0]}</p>
            )}
          </div>
        </div>
      </div>

      <div className="rounded-xl border bg-card p-4">
        <p className="mb-1 text-sm font-semibold">পেমেন্ট মেথড লোগো</p>
        <p className="mb-3 text-xs text-muted-foreground">
          যে মেথড দিয়ে পেমেন্ট হবে, অর্ডারে সেই মেথডের লোগো দেখানো হবে। লোগো আপলোড না করলে ৳ আইকন দেখাবে।
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          {LOGO_FIELDS.map(({ name, label }) => (
            <div key={name} className="space-y-2">
              <Label>{label}</Label>
              <input type="hidden" name={name} value={logos[name]} />
              <div className="flex items-center gap-3">
                <span className="flex h-12 w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted/40">
                  {logos[name] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={logos[name]} alt={label} className="h-full w-full object-contain" />
                  ) : (
                    <span className="text-xs text-muted-foreground">লোগো নেই</span>
                  )}
                </span>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={uploading !== null}
                    onClick={() => pickLogo(name)}
                  >
                    {uploading === name ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Upload className="size-4" />
                    )}
                    আপলোড
                  </Button>
                  {logos[name] && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => setLogos((prev) => ({ ...prev, [name]: "" }))}
                    >
                      <X className="size-4" />
                      সরান
                    </Button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
        {logoError && (
          <p className="mt-3 rounded-lg bg-destructive/10 p-2 text-xs text-destructive">
            {logoError}
          </p>
        )}
        <p className="mt-3 text-xs text-muted-foreground">
          লোগো সেভ করতে নিচের “সেভ করুন” বাটনে চাপুন।
        </p>
      </div>

      <Button type="submit" disabled={pending}>
        {pending ? "সেভ হচ্ছে..." : "সেভ করুন"}
      </Button>

      {state.message && !state.errors && (
        <p className="rounded-lg bg-success-soft p-3 text-sm text-success-hover">{state.message}</p>
      )}
    </form>
  );
}
