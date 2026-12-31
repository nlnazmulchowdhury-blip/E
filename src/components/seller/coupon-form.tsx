"use client";

import { useActionState, useState } from "react";
import { useTranslations } from "next-intl";
import { Plus } from "lucide-react";
import {
  createSellerCoupon,
  type SellerCouponState,
} from "@/lib/actions/seller-coupons";
import type { PromoTool, SellerCouponType } from "@/lib/coupons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const CREATE_LABEL_KEY: Record<PromoTool, string> = {
  REGULAR_VOUCHER: "create",
  OTHER_VOUCHER: "create",
  FREE_SHIPPING: "createFreeShipping",
  FLEXI_COMBO: "createCombo",
  EARLY_BIRD: "createEarlyBird",
  COINS: "createCoins",
};

export function CouponForm({
  defaultStart,
  defaultEnd,
  tool = "REGULAR_VOUCHER",
  products = [],
}: {
  defaultStart: string;
  defaultEnd: string;
  tool?: PromoTool;
  products?: { id: string; title: string }[];
}) {
  const t = useTranslations("SellerCouponForm");
  const tCommon = useTranslations("SellerCommon");
  const [state, formAction, pending] = useActionState<SellerCouponState, FormData>(
    createSellerCoupon,
    {}
  );
  const [type, setType] = useState<SellerCouponType>("PERCENT");

  const isVoucher = tool === "REGULAR_VOUCHER" || tool === "OTHER_VOUCHER";
  const isPercent = !isVoucher || type === "PERCENT";
  const showMinOrder = tool !== "FLEXI_COMBO";
  const isFreeShipping = tool === "FREE_SHIPPING";

  return (
    <form action={formAction} className="space-y-5">
      <input type="hidden" name="tool" value={tool} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {isVoucher ? (
          <>
            <div className="min-w-0">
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

            <div className="min-w-0">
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
          </>
        ) : (
          <p className="rounded-lg bg-primary-soft px-3 py-2 text-sm text-primary-foreground sm:col-span-2">
            {t(`toolHint.${tool}`)}
          </p>
        )}
      </div>

      {tool === "FLEXI_COMBO" && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="min-w-0">
            <Label htmlFor="coupon-qty">{t("comboBuyQty")}</Label>
            <Input
              id="coupon-qty"
              name="buyQuantity"
              type="number"
              min="2"
              step="1"
              placeholder="3"
              required
            />
            {state.errors?.buyQuantity && (
              <p className="mt-1 text-xs text-destructive">{state.errors.buyQuantity[0]}</p>
            )}
          </div>
        </div>
      )}

      {isVoucher && (
        <div className="min-w-0">
          <Label htmlFor="coupon-product">প্রোডাক্ট (ঐচ্ছিক)</Label>
          <select
            id="coupon-product"
            name="productId"
            defaultValue=""
            className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
          >
            <option value="">সব প্রোডাক্ট</option>
            {products.map((product) => (
              <option key={product.id} value={product.id}>
                {product.title}
              </option>
            ))}
          </select>
          {state.errors?.productId && (
            <p className="mt-1 text-xs text-destructive">{state.errors.productId[0]}</p>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {!isFreeShipping && (
          <div className="min-w-0">
            <Label htmlFor="coupon-value">
              {isPercent ? t("discountPercent") : t("discountFixed")}
            </Label>
            <Input
              id="coupon-value"
              name="value"
              type="number"
              min="0.01"
              max={isPercent ? 100 : undefined}
              step="0.01"
              placeholder={isPercent ? "10" : "100"}
              required
            />
            {state.errors?.value && (
              <p className="mt-1 text-xs text-destructive">{state.errors.value[0]}</p>
            )}
          </div>
        )}

        {showMinOrder && (
          <div className="min-w-0">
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
              <p className="mt-1 text-xs text-destructive">
                {state.errors.minOrderAmount[0]}
              </p>
            )}
          </div>
        )}

        {isPercent && !isFreeShipping && tool !== "EARLY_BIRD" && tool !== "COINS" && (
          <div className="min-w-0">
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
        )}

        <div className="min-w-0">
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

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="min-w-0">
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
        <div className="min-w-0">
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
          {pending ? tCommon("creating") : t(CREATE_LABEL_KEY[tool])}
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
