"use client";

import { useActionState, useState } from "react";
import { useTranslations } from "next-intl";
import {
  CircleDollarSign,
  Image as ImageIcon,
  Percent,
  Plus,
  Star,
  Zap,
} from "lucide-react";
import { createCampaign, type CampaignState } from "@/lib/actions/marketing";
import {
  CAMPAIGN_TYPES,
  campaignTypeOption,
  type CampaignType,
} from "@/lib/campaigns";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

const TYPE_ICONS = {
  FLASH_SALE: Zap,
  PERCENTAGE_DISCOUNT: Percent,
  FIXED_AMOUNT_DISCOUNT: CircleDollarSign,
  FEATURED_PRODUCT_REQUEST: Star,
  PROMOTIONAL_BANNER_REQUEST: ImageIcon,
} satisfies Record<CampaignType, typeof Zap>;

export function CampaignForm({
  products,
  defaultStart,
  defaultEnd,
}: {
  products: { id: string; title: string }[];
  defaultStart: string;
  defaultEnd: string;
}) {
  const t = useTranslations("SellerCampaignForm");
  const tCommon = useTranslations("SellerCommon");
  const [state, formAction, pending] = useActionState<CampaignState, FormData>(
    createCampaign,
    {}
  );
  const [type, setType] = useState<CampaignType>("FLASH_SALE");
  const tType = useTranslations("CampaignType");
  const selected = campaignTypeOption(type);

  return (
    <form action={formAction} className="space-y-5">
      <div>
        <Label>{t("type")}</Label>
        <div className="mt-2 grid gap-2 sm:grid-cols-2 xl:grid-cols-5">
          {CAMPAIGN_TYPES.map((option) => {
            const Icon = TYPE_ICONS[option.value];
            const active = type === option.value;
            return (
              <label
                key={option.value}
                className={cn(
                  "flex cursor-pointer flex-col gap-2 rounded-xl border p-3 transition-colors",
                  active
                    ? "border-primary bg-primary/5 ring-1 ring-primary"
                    : "bg-card hover:border-primary/40"
                )}
              >
                <input
                  type="radio"
                  name="type"
                  value={option.value}
                  checked={active}
                  onChange={() => setType(option.value)}
                  className="sr-only"
                />
                <span
                  className={cn(
                    "flex size-8 items-center justify-center rounded-lg",
                    active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                  )}
                >
                  <Icon className="size-4" />
                </span>
                <span className="text-sm font-semibold leading-tight">{tType(`label.${option.value}`)}</span>
                <span className="text-xs text-muted-foreground">{tType(`description.${option.value}`)}</span>
              </label>
            );
          })}
        </div>
        {state.errors?.type && (
          <p className="mt-1 text-xs text-destructive">{state.errors.type[0]}</p>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="campaign-title">{t("name")}</Label>
          <Input
            id="campaign-title"
            name="title"
            placeholder={t("namePlaceholder")}
            minLength={3}
            required
          />
          {state.errors?.title && (
            <p className="mt-1 text-xs text-destructive">{state.errors.title[0]}</p>
          )}
        </div>

        <div>
          <Label htmlFor="campaign-product">
            {selected.requiresProduct ? t("product") : t("linkedProduct")}
          </Label>
          <select
            id="campaign-product"
            name="productId"
            required={selected.requiresProduct}
            defaultValue=""
            className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
          >
            <option value="">{t("selectProduct")}</option>
            {products.map((product) => (
              <option key={product.id} value={product.id}>
                {product.title}
              </option>
            ))}
          </select>
          {state.errors?.productId && (
            <p className="mt-1 text-xs text-destructive">{state.errors.productId[0]}</p>
          )}
          {products.length === 0 && (
            <p className="mt-1 text-xs text-muted-foreground">
              {t("addProductFirst")}
            </p>
          )}
        </div>
      </div>

      {selected.discountKey && (
        <div className="sm:max-w-xs">
          <Label htmlFor="campaign-discount">{tType(`discount.${selected.discountKey}`)}</Label>
          <Input
            id="campaign-discount"
            name="discountValue"
            type="number"
            min="0.01"
            max={selected.value === "PERCENTAGE_DISCOUNT" ? 100 : undefined}
            step="0.01"
            required
          />
          {state.errors?.discountValue && (
            <p className="mt-1 text-xs text-destructive">{state.errors.discountValue[0]}</p>
          )}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="campaign-start">{t("startDate")}</Label>
          <Input
            id="campaign-start"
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
          <Label htmlFor="campaign-end">{t("endDate")}</Label>
          <Input
            id="campaign-end"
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
