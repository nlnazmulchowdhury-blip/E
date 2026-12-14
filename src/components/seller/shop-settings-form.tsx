"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { updateShopSettings, type SellerState } from "@/lib/actions/seller";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";


export function ShopSettingsForm({
  shop,
}: {
  shop: {
    name: string;
    description: string | null;
    address: string | null;
    logoUrl: string | null;
    bannerUrl: string | null;
    bkashNumber: string | null;
    bankName: string | null;
    bankAccountName: string | null;
    bankAccountNo: string | null;
  };
}) {
  const t = useTranslations("SellerShopForm");
  const [state, formAction, pending] = useActionState<SellerState, FormData>(
    updateShopSettings,
    {}
  );

  return (
    <form action={formAction} className="max-w-xl space-y-5 rounded-xl border bg-card p-6">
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
        <Label htmlFor="address">{t("shopAddress")}</Label>
        <Textarea
          id="address"
          name="address"
          rows={2}
          defaultValue={shop.address ?? ""}
          placeholder={t("addressPlaceholder")}
        />
        {state.errors?.address && (
          <p className="mt-1 text-xs text-destructive">{state.errors.address[0]}</p>
        )}
      </div>

      <Button type="submit" disabled={pending}>
        {pending ? t("saving") : t("save")}
      </Button>

      {state.message && !state.errors && (
        <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{state.message}</p>
      )}
    </form>
  );
}