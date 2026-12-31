"use client";

import { ArrowRight, Check, Circle, Lightbulb } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

export type ContentScoreInput = {
  title: string;
  categoryId: string;
  imageCount: number;
  attrFilled: number;
  attrTotal: number;
  price: string;
  compareAtPrice: string;
  stock: string;
  sku: string;
  description: string;
  highlights: string;
  weight: string;
  packageLength: string;
  packageWidth: string;
  packageHeight: string;
  warrantyType: string;
};

type ScoreItem = { label: string; done: boolean; tip?: string; target?: string };
type ScoreSection = { title: string; items: ScoreItem[] };

function hasText(v: string) {
  return v.trim().length > 0;
}

// চেকলিস্টের আইটেমে ক্লিক করলে সংশ্লিষ্ট ঘরে স্ক্রল করে নিয়ে যায়;
// সেকশন ভাঁজ করা থাকলে আগে সেটা খুলে দেয়
function scrollToField(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  const section = el.closest("[data-form-section]");
  const body = section?.querySelector<HTMLElement>("[data-section-body]");
  if (body?.classList.contains("hidden")) {
    section?.querySelector<HTMLButtonElement>("[data-section-toggle]")?.click();
  }
  requestAnimationFrame(() => {
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement || el instanceof HTMLButtonElement) {
      el.focus({ preventScroll: true });
    }
  });
}

export function ContentScore({ input }: { input: ContentScoreInput }) {
  const t = useTranslations("SellerContentScore");

  const sections: ScoreSection[] = [
    {
      title: t("secBasic"),
      items: [
        {
          label: t("itemTitle"),
          done: input.title.trim().length >= 3,
          tip: t("tipTitle"),
          target: "title",
        },
        {
          label: t("itemCategory"),
          done: !!input.categoryId,
          tip: t("tipCategory"),
          target: "categoryId",
        },
        {
          label: t("itemImages"),
          target: "product-images",
          done: input.imageCount >= 3,
          tip:
            input.imageCount > 0
              ? t("tipImagesMore", { count: Math.max(0, 3 - input.imageCount) })
              : t("tipImagesNone"),
        },
      ],
    },
    {
      title: t("secSpecs"),
      items: [
        input.attrTotal > 0
          ? {
              label:
                input.attrFilled >= input.attrTotal
                  ? t("itemAttrDone")
                  : t("itemAttrFill", { filled: input.attrFilled, total: input.attrTotal }),
              done: input.attrFilled >= input.attrTotal,
              tip: t("tipAttr"),
              target: "product-attributes",
            }
          : {
              label: t("itemAttrNone"),
              done: true,
            },
      ],
    },
    {
      title: t("secPrice"),
      items: [
        {
          label: t("itemPrice"),
          done: Number(input.price) > 0,
          tip: t("tipPrice"),
          target: "price",
        },
        {
          label: t("itemCompare"),
          done: Number(input.compareAtPrice) > 0,
          tip: t("tipCompare"),
          target: "compareAtPrice",
        },
        {
          label: t("itemStock"),
          done: hasText(input.stock) && Number(input.stock) > 0,
          tip: t("tipStock"),
          target: "stock",
        },
      ],
    },
    {
      title: t("secDescription"),
      items: [
        {
          label: t("itemDescription"),
          done: input.description.trim().length >= 10,
          tip: t("tipDescription"),
          target: "description",
        },
        {
          label: t("itemHighlights"),
          done: hasText(input.highlights),
          tip: t("tipHighlights"),
          target: "highlights",
        },
      ],
    },
    {
      title: t("secShipping"),
      items: [
        {
          label: t("itemWeight"),
          done: Number(input.weight) > 0,
          tip: t("tipWeight"),
          target: "weight",
        },
        {
          label: t("itemDimensions"),
          done:
            Number(input.packageLength) > 0 &&
            Number(input.packageWidth) > 0 &&
            Number(input.packageHeight) > 0,
          tip: t("tipDimensions"),
          target: "packageLength",
        },
        {
          label: t("itemWarranty"),
          done: !!input.warrantyType,
          tip: t("tipWarranty"),
          target: "warrantyType",
        },
      ],
    },
  ];

  let done = 0;
  let total = 0;
  for (const s of sections) {
    for (const item of s.items) {
      total += 1;
      if (item.done) done += 1;
    }
  }
  const percent = total > 0 ? Math.round((done / total) * 100) : 0;
  const label = percent >= 75 ? t("excellent") : percent >= 45 ? t("good") : t("weak");

  const firstOpen = sections
    .flatMap((s) => s.items)
    .find((item) => !item.done && item.tip);
  const tone =
    percent >= 75
      ? { text: "text-success-hover", bar: "bg-success" }
      : percent >= 45
        ? { text: "text-warning-hover", bar: "bg-warning" }
        : { text: "text-danger-hover", bar: "bg-danger" };

  return (
    <aside className="space-y-4">
      <div className="overflow-hidden rounded-2xl border bg-card shadow-sm">
        {/* উপরে স্কোর ও প্রগ্রেস বার */}
        <div className="space-y-3 p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold">{t("title")}</h2>
            </div>
            <span
              className={cn(
                "inline-flex shrink-0 items-center text-xs font-semibold tabular-nums",
                tone.text
              )}
            >
              {label} · {percent}%
            </span>
          </div>
          <div
            className="h-2 w-full overflow-hidden rounded-full bg-muted"
            role="progressbar"
            aria-valuenow={percent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={t("title")}
          >
            <div
              className={cn("h-full rounded-full transition-all duration-300", tone.bar)}
              style={{ width: `${percent}%` }}
            />
          </div>
        </div>

        {/* সেকশনভিত্তিক চেকলিস্ট */}
        <div className="divide-y border-t">
          {sections.map((section) => {
            const sectionDone = section.items.filter((i) => i.done).length;
            const allDone = sectionDone === section.items.length;
            return (
              <div key={section.title} className="space-y-2 px-4 py-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-foreground">{section.title}</p>
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums",
                      allDone
                        ? "bg-success-soft text-success-hover"
                        : "bg-muted text-muted-foreground"
                    )}
                  >
                    {sectionDone}/{section.items.length}
                  </span>
                </div>
                <ul className="space-y-0.5">
                  {section.items.map((item) => {
                    const content = (
                      <>
                        {item.done ? (
                          <span className="mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full bg-success-soft">
                            <Check className="size-3 text-success-hover" strokeWidth={2} />
                          </span>
                        ) : (
                          <span className="mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border border-neutral-border">
                            <Circle
                              className="size-2 fill-transparent text-muted-foreground/50"
                              strokeWidth={2}
                            />
                          </span>
                        )}
                        <span
                          className={cn(
                            "min-w-0 flex-1 text-left",
                            item.done ? "text-muted-foreground" : "font-medium text-foreground"
                          )}
                        >
                          {item.label}
                        </span>
                      </>
                    );
                    return (
                      <li key={item.label}>
                        {item.target ? (
                          <button
                            type="button"
                            onClick={() => scrollToField(item.target as string)}
                            className="flex w-full items-start gap-2 rounded-lg px-1.5 py-1 text-xs leading-5 transition-colors hover:bg-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                          >
                            {content}
                          </button>
                        ) : (
                          <div className="flex items-start gap-2 px-1.5 py-1 text-xs leading-5">
                            {content}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
      </div>

      {/* পরামর্শ কার্ড */}
      <div className="overflow-hidden rounded-2xl border bg-card shadow-sm">
        <div className="flex items-center gap-2 border-b px-4 py-3">
          <span className="flex size-6 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
            <Lightbulb className="size-3.5" strokeWidth={1.8} />
          </span>
          <h2 className="text-sm font-semibold">{t("tips")}</h2>
        </div>
        {firstOpen ? (
          <div className="space-y-3 p-4">
            <div className="space-y-1">
              <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                {t("nextStep")}
              </p>
              <p className="text-sm font-semibold leading-5 text-foreground">{firstOpen.label}</p>
              <p className="text-xs leading-5 text-muted-foreground">{firstOpen.tip}</p>
            </div>
            {firstOpen.target && (
              <button
                type="button"
                onClick={() => scrollToField(firstOpen.target as string)}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
              >
                {t("goToField")}
                <ArrowRight className="size-3.5" strokeWidth={1.8} />
              </button>
            )}
          </div>
        ) : (
          <div className="flex items-start gap-2 p-4">
            <span className="mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full bg-success-soft">
              <Check className="size-3 text-success-hover" strokeWidth={2} />
            </span>
            <p className="text-xs leading-5 text-muted-foreground">{t("allDone")}</p>
          </div>
        )}
      </div>
    </aside>
  );
}
