"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { applyForSeller, type SellerState } from "@/lib/actions/seller";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export function BecomeSellerForm() {
  const t = useTranslations("SellerShopForm");
  const [state, formAction, pending] = useActionState<SellerState, FormData>(
    applyForSeller,
    {}
  );

  return (
    <form action={formAction} className="space-y-5 rounded-xl border bg-card p-6">
      <div>
        <Label htmlFor="shopName">{t("shopName")}</Label>
        <Input id="shopName" name="shopName" placeholder={t("shopNamePlaceholder")} />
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
          placeholder={t("descriptionPlaceholder")}
        />
        {state.errors?.description && (
          <p className="mt-1 text-xs text-destructive">{state.errors.description[0]}</p>
        )}
      </div>

      <div>
        <Label htmlFor="address">{t("shopAddress")}</Label>
        <Input id="address" name="address" placeholder={t("addressPlaceholder")} />
        {state.errors?.address && (
          <p className="mt-1 text-xs text-destructive">{state.errors.address[0]}</p>
        )}
      </div>

      <div>
        <Label htmlFor="phone">{t("phone")}</Label>
        <Input id="phone" name="phone" placeholder="01XXXXXXXXX" />
        {state.errors?.phone && (
          <p className="mt-1 text-xs text-destructive">{state.errors.phone[0]}</p>
        )}
      </div>

      <div className="rounded-lg border bg-muted/40 p-4">
        <p className="mb-3 text-sm font-semibold">{t("paymentInfo")}</p>
        <p className="mb-4 text-xs text-muted-foreground">
          {t("paymentHintShort")}
        </p>
        <div className="space-y-4">
          <div>
            <Label htmlFor="bkashNumber">{t("bkashNumber")}</Label>
            <Input id="bkashNumber" name="bkashNumber" placeholder="01XXXXXXXXX" />
            {state.errors?.bkashNumber && (
              <p className="mt-1 text-xs text-destructive">{state.errors.bkashNumber[0]}</p>
            )}
          </div>
          <div>
            <Label htmlFor="bankName">{t("bankName")}</Label>
            <Input id="bankName" name="bankName" placeholder={t("bankPlaceholder")} />
          </div>
          <div>
            <Label htmlFor="bankAccountName">{t("accountHolder")}</Label>
            <Input id="bankAccountName" name="bankAccountName" />
          </div>
          <div>
            <Label htmlFor="bankAccountNo">{t("accountNo")}</Label>
            <Input id="bankAccountNo" name="bankAccountNo" />
          </div>
        </div>
      </div>

      <Button type="submit" disabled={pending} className="w-full sm:w-auto">
        {pending ? t("applying") : t("apply")}
      </Button>

      {state.message && !state.errors && (
        <p className="rounded-lg bg-success-soft p-3 text-sm text-success-hover">{state.message}</p>
      )}
    </form>
  );
}
