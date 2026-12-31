"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import {
  Coins,
  Gift,
  Info,
  Ticket,
  TicketPercent,
  Timer,
  Truck,
} from "lucide-react";
import type { ComponentType } from "react";
import {
  type PromoTool,
} from "@/lib/coupons";
import Link from "next/link";
import { cn } from "@/lib/utils";

type ToolCard = {
  tool: PromoTool;
  icon: ComponentType<{ className?: string }>;
  tag: "conversion" | "basket";
  categories: ToolCategoryKey[];
  nameKey: string;
  descKey: string;
};

type ToolCategoryKey = "popular" | "conversion" | "basket";

const TOOL_CARDS: ToolCard[] = [
  {
    tool: "REGULAR_VOUCHER",
    icon: Ticket,
    tag: "conversion",
    categories: ["popular", "conversion", "basket"],
    nameKey: "toolRegularVoucher",
    descKey: "toolRegularDesc",
  },
  {
    tool: "OTHER_VOUCHER",
    icon: TicketPercent,
    tag: "conversion",
    categories: ["popular", "conversion"],
    nameKey: "toolOtherVouchers",
    descKey: "toolOtherDesc",
  },
  {
    tool: "FREE_SHIPPING",
    icon: Truck,
    tag: "conversion",
    categories: ["popular", "conversion"],
    nameKey: "toolFreeShipping",
    descKey: "toolFreeShippingDesc",
  },
  {
    tool: "FLEXI_COMBO",
    icon: Gift,
    tag: "basket",
    categories: ["popular", "basket"],
    nameKey: "toolFlexiCombo",
    descKey: "toolFlexiComboDesc",
  },
  {
    tool: "EARLY_BIRD",
    icon: Timer,
    tag: "conversion",
    categories: ["popular", "conversion"],
    nameKey: "toolEarlyBird",
    descKey: "toolEarlyBirdDesc",
  },
  {
    tool: "COINS",
    icon: Coins,
    tag: "conversion",
    categories: ["popular", "conversion"],
    nameKey: "toolCoins",
    descKey: "toolCoinsDesc",
  },
];

const TOOL_NAME_KEY: Record<PromoTool, string> = {
  REGULAR_VOUCHER: "toolRegularVoucher",
  OTHER_VOUCHER: "toolOtherVouchers",
  FREE_SHIPPING: "toolFreeShipping",
  FLEXI_COMBO: "toolFlexiCombo",
  EARLY_BIRD: "toolEarlyBird",
  COINS: "toolCoins",
};

const categories: { key: ToolCategoryKey; labelKey: string }[] = [
  { key: "popular", labelKey: "popularTools" },
  { key: "conversion", labelKey: "improveConversion" },
  { key: "basket", labelKey: "improveBasket" },
];

export function SellerCouponsBoard({
  dateLocale,
}: {
  dateLocale: string;
}) {
  const t = useTranslations("SellerCoupons");
  const [category, setCategory] = useState<ToolCategoryKey>("popular");
  const visibleTools = useMemo(
    () => TOOL_CARDS.filter((card) => card.categories.includes(category)),
    [category]
  );

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t("heading")}</h1>

      <div className="flex items-start gap-2 rounded-xl border bg-card px-4 py-3 text-sm text-muted-foreground">
        <Info className="mt-0.5 size-4 shrink-0 text-primary" />
        <p>{t("banner")}</p>
      </div>

      <section className="rounded-xl border bg-card p-4 sm:p-5">
        <h2 className="text-lg font-semibold">{t("toolCollection")}</h2>

        <div className="mt-3 flex flex-wrap gap-2">
          {categories.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setCategory(item.key)}
              aria-pressed={category === item.key}
              className={cn(
                "rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
                category === item.key
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:text-foreground"
              )}
            >
              {t(item.labelKey)}
            </button>
          ))}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {visibleTools.map((card) => {
            return (
              <Link
                key={card.tool}
                href={`/seller/coupons/new?tool=${card.tool}`}
                scroll={false}
                className={cn(
                  "flex min-w-0 items-start gap-3 rounded-xl border p-4 text-left transition-colors",
                  "bg-background hover:border-primary/50 hover:bg-primary-soft/20"
                )}
              >
                <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary-soft text-primary-hover">
                  <card.icon className="size-6" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{t(card.nameKey)}</span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    {t(card.descKey)}
                  </span>
                  <span
                    className={cn(
                      "mt-2 inline-block rounded px-2 py-0.5 text-[11px] font-medium",
                      card.tag === "conversion"
                        ? "bg-primary-soft text-primary-hover"
                        : "bg-success-soft text-success-hover"
                    )}
                  >
                    {card.tag === "conversion" ? t("tagConversion") : t("tagBasket")}
                  </span>
                </span>
              </Link>
            );
          })}
        </div>
      </section>

    </div>
  );
}
