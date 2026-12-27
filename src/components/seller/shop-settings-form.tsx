"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { updateShopSettings, checkShopUsernameAvailability, type SellerState } from "@/lib/actions/seller";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Check, X, Loader2 } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";


export function ShopSettingsForm({
  shop,
}: {
  shop: {
    name: string;
    username: string | null;
    description: string | null;
    address: string | null;
    tinNumber: string | null;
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
  const [username, setUsername] = useState(shop.username ?? "");
  const [availability, setAvailability] = useState<boolean | null>(null);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    const trimmed = username.trim();
    if (!trimmed || !/^[A-Za-z0-9._-]{1,30}$/.test(trimmed)) {
      setAvailability(null);
      setChecking(false);
      return;
    }
    setChecking(true);
    const timer = setTimeout(async () => {
      const res = await checkShopUsernameAvailability(trimmed);
      setAvailability(res.available);
      setChecking(false);
    }, 400);
    return () => clearTimeout(timer);
  }, [username]);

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
        <Label htmlFor="username">ইউজারনেম</Label>
        <div className="relative">
          <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground">
            @
          </span>
          <Input
            id="username"
            name="username"
            value={username}
            onChange={(e) =>
              setUsername(e.target.value.replace(/^@+/, "").replace(/\s+/g, ""))
            }
            placeholder="username"
            required
            maxLength={30}
            autoComplete="username"
            spellCheck={false}
            className="pl-7 pr-9"
          />
          <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2">
            {checking ? (
              <Loader2 className="size-4 animate-spin text-muted-foreground" />
            ) : availability === true ? (
              <Check className="size-4 text-success" />
            ) : availability === false ? (
              <X className="size-4 text-danger" />
            ) : null}
          </span>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          স্পেস ছাড়া ইংরেজি অক্ষর, সংখ্যা, _ . - ব্যবহার করুন
        </p>
        {state.errors?.username && (
          <p className="mt-1 text-xs text-destructive">{state.errors.username[0]}</p>
        )}
        {availability === false && !state.errors?.username && (
          <p className="mt-1 text-xs text-danger">এই ইউজারনেম পাওয়া যাচ্ছে না</p>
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
        <Label htmlFor="tinNumber">GST / TIN নম্বর</Label>
        <Input id="tinNumber" name="tinNumber" defaultValue={shop.tinNumber ?? ""} />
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
        <p className="rounded-lg bg-success-soft p-3 text-sm text-success-hover">{state.message}</p>
      )}
    </form>
  );
}