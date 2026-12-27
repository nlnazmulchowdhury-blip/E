"use client";

import { useActionState, useState } from "react";
import { useTranslations } from "next-intl";
import { Plus } from "lucide-react";
import {
  createSellerCoupon,
  type SellerCouponState,
} from "@/lib/actions/seller-coupons";
import type { SellerCouponType } from "@/lib/coupons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function CouponForm({
  defaultStart,
  defaultEnd,
}: {
  defaultStart: string;
  defaultEnd: string;
}) {
  const t = useTranslations("SellerCouponForm");
  const tCommon = useTranslations("SellerCommon");
  const [state, formAction, pending] = useActionState<SellerCouponState, FormData>(
    createSellerCoupon,
    {}
  );
  const [type, setType] = useState<SellerCouponType>("PERCENT");

  return (
    <form action={formAction} className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="coupon-code">{t("couponCode")}</Label>
          <Input
            id="coupon-code"
            name="code"
            placeholder={t("codePlaceholder")}
            className="font-mono uppercase"
            maxLength={32}
            required
          />
          {state.errors?.code && (
            <p className="mt-1 text-xs text-destructive">{state.errors.code[0]}</p>
          )}
        </div>

        <div>
          <Label htmlFor="coupon-type">{t("typeLabel")}</Label>
          <select
            id="coupon-type"
            name="type"
            value={type}
            onChange={(event) => setType(event.target.value as SellerCouponType)}
            className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
          >
            <option value="PERCENT">{t("typePercent")}</option>
            <option value="FIXED">{t("typeFixed")}</option>
          </select>
          {state.errors?.type && (
            <p className="mt-1 text-xs text-destructive">{state.errors.type[0]}</p>
          )}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <Label htmlFor="coupon-value">
            {type === "PERCENT" ? t("discountPercent") : t("discountFixed")}
          </Label>
          <Input
            id="coupon-value"
            name="value"
            type="number"
            min="0.01"
            max={type === "PERCENT" ? 100 : undefined}
            step="0.01"
            placeholder={type === "PERCENT" ? "10" : "100"}
            required
          />
          {state.errors?.value && (
            <p className="mt-1 text-xs text-destructive">{state.errors.value[0]}</p>
          )}
        </div>

        <div>
          <Label htmlFor="coupon-min">{t("minOrderAmount")}</Label>
          <Input
            id="coupon-min"
            name="minOrderAmount"
            type="number"
            min="0"
            step="1"
            placeholder="0"
          />
          {state.errors?.minOrderAmount && (
            <p className="mt-1 text-xs text-destructive">{state.errors.minOrderAmount[0]}</p>
          )}
        </div>

        {type === "PERCENT" ? (
          <div>
            <Label htmlFor="coupon-max">{t("maxDiscount")}</Label>
            <Input
              id="coupon-max"
              name="maxDiscount"
              type="number"
              min="0.01"
              step="0.01"
              placeholder={t("maxPlaceholder")}
            />
            {state.errors?.maxDiscount && (
              <p className="mt-1 text-xs text-destructive">{state.errors.maxDiscount[0]}</p>
            )}
          </div>
        ) : null}

        <div>
          <Label htmlFor="coupon-limit">{t("usageLimit")}</Label>
          <Input
            id="coupon-limit"
            name="usageLimit"
            type="number"
            min="1"
            step="1"
            placeholder={t("unlimitedPlaceholder")}
          />
          {state.errors?.usageLimit && (
            <p className="mt-1 text-xs text-destructive">{state.errors.usageLimit[0]}</p>
          )}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="coupon-start">{t("startDate")}</Label>
          <Input
            id="coupon-start"
            name="startsAt"
            type="datetime-local"
            defaultValue={defaultStart}
            required
          />
          {state.errors?.startsAt && (
            <p className="mt-1 text-xs text-destructive">{state.errors.startsAt[0]}</p>
          )}
        </div>
        <div>
          <Label htmlFor="coupon-end">{t("expiryDate")}</Label>
          <Input
            id="coupon-end"
            name="endsAt"
            type="datetime-local"
            defaultValue={defaultEnd}
            required
          />
          {state.errors?.endsAt && (
            <p className="mt-1 text-xs text-destructive">{state.errors.endsAt[0]}</p>
          )}
        </div>
      </div>

      <label className="flex w-fit items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="isActive"
          defaultChecked
          className="size-4 rounded border-input accent-primary"
        />
                        {t("activateNow")}
      </label>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>
          <Plus className="size-4" />
          {pending ? tCommon("creating") : t("create")}
        </Button>
        {state.message && !state.errors && (
          <p className="rounded-lg bg-success-soft px-3 py-2 text-sm text-success-hover">
            {state.message}
          </p>
        )}
      </div>

    </form>
  );
}
