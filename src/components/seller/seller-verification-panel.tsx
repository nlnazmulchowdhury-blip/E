"use client";

import { useActionState } from "react";
import { Clock, Store, ShieldCheck } from "lucide-react";
import { updateSellerVerificationInfo, type SellerState } from "@/lib/actions/seller";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

// অনুমোদনের আগে সেলার এই প্যানেলটাই দেখে — নিজের দেওয়া তথ্য দেখতে ও ঠিক করতে পারে
export function SellerVerificationPanel({
  shop,
  email,
}: {
  shop: {
    name: string;
    description: string | null;
    address: string | null;
    bkashNumber: string | null;
    bankName: string | null;
    bankAccountName: string | null;
    bankAccountNo: string | null;
    phone: string | null;
  };
  email: string | null;
}) {
  const [state, formAction, pending] = useActionState<SellerState, FormData>(
    updateSellerVerificationInfo,
    {}
  );

  return (
    <div className="space-y-6">
      <div className="rounded-xl border bg-card p-6">
        <div className="flex items-start gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Store className="size-5" />
          </span>
          <div className="min-w-0">
            <h1 className="text-xl font-bold">{shop.name}</h1>
            <p className="text-sm text-muted-foreground">
              {email ? `${email} দিয়ে লগইন আছেন` : "লগইন সফল হয়েছে"}
            </p>
          </div>
        </div>

        <div className="mt-5 flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          <Clock className="size-4 shrink-0" />
          <p>
            <span className="font-semibold">তথ্য যাচাই চলছে।</span> অ্যাডমিন আপনার তথ্য দেখে
            অনুমোদন দিলে প্রোডাক্ট, অর্ডার ও আয়ের সব অংশ খুলে যাবে।
          </p>
        </div>

        <div className="mt-4 grid gap-2 text-sm text-muted-foreground">
          <p className="flex items-center gap-2">
            <ShieldCheck className="size-4 text-emerald-600" /> লগইন সম্পন্ন
          </p>
          <p className="flex items-center gap-2">
            <Clock className="size-4 text-amber-600" /> তথ্য যাচাই — অ্যাডমিনের কাজ
          </p>
          <p className="flex items-center gap-2">
            <Store className="size-4" /> অনুমোদনের পরে সেলার প্যানেল
          </p>
        </div>
      </div>

      <form action={formAction} className="space-y-5 rounded-xl border bg-card p-6">
        <div>
          <h2 className="font-semibold">আপনার তথ্য</h2>
          <p className="text-sm text-muted-foreground">
            ভুল থাকলে ঠিক করে সেভ করুন। যাচাইয়ের সময় এই তথ্যই দেখা হবে।
          </p>
        </div>

        <div>
          <Label htmlFor="shopName">শপের নাম *</Label>
          <Input id="shopName" name="shopName" defaultValue={shop.name} />
          {state.errors?.shopName && (
            <p className="mt-1 text-xs text-destructive">{state.errors.shopName[0]}</p>
          )}
        </div>

        <div>
          <Label htmlFor="description">শপের বিবরণ *</Label>
          <Textarea
            id="description"
            name="description"
            rows={3}
            defaultValue={shop.description ?? ""}
          />
          {state.errors?.description && (
            <p className="mt-1 text-xs text-destructive">{state.errors.description[0]}</p>
          )}
        </div>

        <div>
          <Label htmlFor="phone">মোবাইল নম্বর (ঐচ্ছিক)</Label>
          <Input id="phone" name="phone" defaultValue={shop.phone ?? ""} placeholder="01XXXXXXXXX" />
          {state.errors?.phone && (
            <p className="mt-1 text-xs text-destructive">{state.errors.phone[0]}</p>
          )}
        </div>

        <div>
          <Label htmlFor="address">শপের ঠিকানা (ঐচ্ছিক)</Label>
          <Textarea id="address" name="address" rows={2} defaultValue={shop.address ?? ""} />
          {state.errors?.address && (
            <p className="mt-1 text-xs text-destructive">{state.errors.address[0]}</p>
          )}
        </div>

        <div className="rounded-lg border bg-muted/40 p-4">
          <p className="mb-1 text-sm font-semibold">পেমেন্ট তথ্য (ঐচ্ছিক)</p>
          <p className="mb-4 text-xs text-muted-foreground">
            বিক্রির টাকা তুলতে এই তথ্য লাগে — পরে সেটিংস থেকেও বদলাতে পারবেন
          </p>
          <div className="space-y-4">
            <div>
              <Label htmlFor="bkashNumber">বিকাশ নম্বর</Label>
              <Input
                id="bkashNumber"
                name="bkashNumber"
                defaultValue={shop.bkashNumber ?? ""}
                placeholder="01XXXXXXXXX"
              />
              {state.errors?.bkashNumber && (
                <p className="mt-1 text-xs text-destructive">{state.errors.bkashNumber[0]}</p>
              )}
            </div>
            <div>
              <Label htmlFor="bankName">ব্যাংকের নাম</Label>
              <Input id="bankName" name="bankName" defaultValue={shop.bankName ?? ""} />
            </div>
            <div>
              <Label htmlFor="bankAccountName">অ্যাকাউন্টধারীর নাম</Label>
              <Input
                id="bankAccountName"
                name="bankAccountName"
                defaultValue={shop.bankAccountName ?? ""}
              />
            </div>
            <div>
              <Label htmlFor="bankAccountNo">অ্যাকাউন্ট নম্বর</Label>
              <Input
                id="bankAccountNo"
                name="bankAccountNo"
                defaultValue={shop.bankAccountNo ?? ""}
              />
            </div>
          </div>
        </div>

        <Button type="submit" disabled={pending}>
          {pending ? "সেভ হচ্ছে..." : "তথ্য সেভ করুন"}
        </Button>

        {state.message && !state.errors && (
          <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{state.message}</p>
        )}
      </form>
    </div>
  );
}
