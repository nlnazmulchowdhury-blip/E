"use client";

import { useTranslations } from "next-intl";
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
  const t = useTranslations("SellerShopForm");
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
              {email ? t("loggedInWith", { email }) : t("loggedIn")}
            </p>
          </div>
        </div>

        <div className="mt-5 flex items-center gap-2 rounded-lg border border-primary bg-primary p-3 text-sm text-warning-hover">
          <Clock className="size-4 shrink-0" />
          <p>
            <span className="font-semibold">{t("verifyingTitle")}</span> {t("verifyingBody")}
          </p>
        </div>

        <div className="mt-4 grid gap-2 text-sm text-muted-foreground">
          <p className="flex items-center gap-2">
            <ShieldCheck className="size-4 text-success" /> {t("loginDone")}
          </p>
          <p className="flex items-center gap-2">
            <Clock className="size-4 text-warning-hover" /> {t("verifyingStep")}
          </p>
          <p className="flex items-center gap-2">
            <Store className="size-4" /> {t("panelAfter")}
          </p>
        </div>
      </div>

      <form action={formAction} className="space-y-5 rounded-xl border bg-card p-6">
        <div>
          <h2 className="font-semibold">{t("yourInfo")}</h2>
          <p className="text-sm text-muted-foreground">
            {t("yourInfoHint")}
          </p>
        </div>

        <div>
          <Label htmlFor="shopName">{t("shopName")}</Label>
          <Input id="shopName" name="shopName" defaultValue={shop.name} />
          {state.errors?.shopName && (
            <p className="mt-1 text-xs text-destructive">{state.errors.shopName[0]}</p>
          )}
        </div>

        <div>
          <Label htmlFor="description">{t("shopDescription")}</Label>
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
          <Label htmlFor="phone">{t("phone")}</Label>
          <Input id="phone" name="phone" defaultValue={shop.phone ?? ""} placeholder="01XXXXXXXXX" />
          {state.errors?.phone && (
            <p className="mt-1 text-xs text-destructive">{state.errors.phone[0]}</p>
          )}
        </div>

        <div>
          <Label htmlFor="address">{t("shopAddress")}</Label>
          <Textarea id="address" name="address" rows={2} defaultValue={shop.address ?? ""} />
          {state.errors?.address && (
            <p className="mt-1 text-xs text-destructive">{state.errors.address[0]}</p>
          )}
        </div>

        <div className="rounded-lg border bg-muted/40 p-4">
          <p className="mb-1 text-sm font-semibold">{t("paymentInfo")}</p>
          <p className="mb-4 text-xs text-muted-foreground">
            {t("paymentHint")}
          </p>
          <div className="space-y-4">
            <div>
              <Label htmlFor="bkashNumber">{t("bkashNumber")}</Label>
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
              <Label htmlFor="bankName">{t("bankName")}</Label>
              <Input id="bankName" name="bankName" defaultValue={shop.bankName ?? ""} />
            </div>
            <div>
              <Label htmlFor="bankAccountName">{t("accountHolder")}</Label>
              <Input
                id="bankAccountName"
                name="bankAccountName"
                defaultValue={shop.bankAccountName ?? ""}
              />
            </div>
            <div>
              <Label htmlFor="bankAccountNo">{t("accountNo")}</Label>
              <Input
                id="bankAccountNo"
                name="bankAccountNo"
                defaultValue={shop.bankAccountNo ?? ""}
              />
            </div>
          </div>
        </div>

        <Button type="submit" disabled={pending}>
          {pending ? t("saving") : t("saveInfo")}
        </Button>

        {state.message && !state.errors && (
          <p className="rounded-lg bg-success-soft p-3 text-sm text-success-hover">{state.message}</p>
        )}
      </form>
    </div>
  );
}
