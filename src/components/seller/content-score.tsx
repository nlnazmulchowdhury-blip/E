"use client";

import { ArrowRight, Check, Circle, Lightbulb } from "lucide-react";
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

export function buildContentScore(v: ContentScoreInput): {
  sections: ScoreSection[];
  done: number;
  total: number;
  percent: number;
  label: string;
} {
  const sections: ScoreSection[] = [
    {
      title: "প্রাথমিক তথ্য",
      items: [
        {
          label: "প্রোডাক্টের নাম দিন",
          done: v.title.trim().length >= 3,
          tip: "ব্র্যান্ড ও মডেলসহ পরিষ্কার নাম লিখুন — সার্চে সহজে পাওয়া যাবে",
          target: "title",
        },
        {
          label: "ক্যাটাগরি নির্বাচন করুন",
          done: !!v.categoryId,
          tip: "সঠিক ক্যাটাগরি দিলে কাস্টমার সহজে খুঁজে পাবে",
          target: "categoryId",
        },
        {
          label: "কমপক্ষে ৩টি ছবি দিন",
          target: "product-images",
          done: v.imageCount >= 3,
          tip:
            v.imageCount > 0
              ? `আরও ${Math.max(0, 3 - v.imageCount)}টি ছবি দিন`
              : "প্রোডাক্টের ছবি দিন",
        },
      ],
    },
    {
      title: "প্রোডাক্ট স্পেসিফিকেশন",
      items: [
        v.attrTotal > 0
          ? {
              label: v.attrFilled >= v.attrTotal ? "সব তথ্য পূরণ হয়েছে" : `${v.attrFilled}/${v.attrTotal} তথ্য পূরণ করুন`,
              done: v.attrFilled >= v.attrTotal,
              tip: "যত বেশি তথ্য দেবেন, কাস্টমার তত আস্থা পাবে",
              target: "product-attributes",
            }
          : {
              label: "এই ক্যাটাগরিতে তথ্য নেই",
              done: true,
            },
      ],
    },
    {
      title: "দাম, স্টক ও ভ্যারিয়েন্ট",
      items: [
        {
          label: "দাম দিন",
          done: Number(v.price) > 0,
          tip: "সঠিক দাম দিলে অর্ডার বাড়ে",
          target: "price",
        },
        {
          label: "আগের দাম দিন",
          done: Number(v.compareAtPrice) > 0,
          tip: "আগের দাম দিন — কাস্টমার ছাড় দেখবে",
          target: "compareAtPrice",
        },
        {
          label: "স্টক দিন",
          done: hasText(v.stock) && Number(v.stock) > 0,
          tip: "হাতে থাকা পরিমাণ লিখুন",
          target: "stock",
        },
      ],
    },
    {
      title: "প্রোডাক্ট বিবরণ",
      items: [
        {
          label: "কমপক্ষে ১০ অক্ষরের বিবরণ",
          done: v.description.trim().length >= 10,
          tip: "কমপক্ষে ১০ অক্ষরে প্রোডাক্টের বিবরণ লিখুন",
          target: "description",
        },
        {
          label: "হাইলাইটস দিন",
          done: hasText(v.highlights),
          tip: "৩–৫টি মূল সুবিধা সংক্ষেপে লিখুন",
          target: "highlights",
        },
      ],
    },
    {
      title: "শিপিং ও ওয়ারেন্টি",
      items: [
        {
          label: "প্যাকেজের ওজন দিন",
          done: Number(v.weight) > 0,
          tip: "সঠিক ওজন দিলে কুরিয়ার চার্জ ঠিক থাকে",
          target: "weight",
        },
        {
          label: "প্যাকেজের মাপ দিন",
          done:
            Number(v.packageLength) > 0 &&
            Number(v.packageWidth) > 0 &&
            Number(v.packageHeight) > 0,
          tip: "প্যাকেজের দৈর্ঘ্য, প্রস্থ ও উচ্চতা দিন",
          target: "packageLength",
        },
        {
          label: "ওয়ারেন্টির তথ্য দিন",
          done: !!v.warrantyType,
          tip: "ওয়ারেন্টি না থাকলে 'নেই' বেছে নিন",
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
  const label = percent >= 75 ? "চমৎকার" : percent >= 45 ? "ভালো" : "দুর্বল";
  return { sections, done, total, percent, label };
}

export function ContentScore({ input }: { input: ContentScoreInput }) {
  const { sections, percent, label } = buildContentScore(input);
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
    <aside className="space-y-4 lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:self-start lg:overflow-y-auto lg:pr-1 lg:[scrollbar-width:thin]">
      <div className="overflow-hidden rounded-2xl border bg-card shadow-sm">
        {/* উপরে স্কোর ও প্রগ্রেস বার */}
        <div className="space-y-3 p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold">কনটেন্ট স্কোর</h2>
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
            aria-label="কনটেন্ট স্কোর"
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
          <h2 className="text-sm font-semibold">পরামর্শ</h2>
        </div>
        {firstOpen ? (
          <div className="space-y-3 p-4">
            <div className="space-y-1">
              <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                পরের ধাপ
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
                ঘরে যান
                <ArrowRight className="size-3.5" strokeWidth={1.8} />
              </button>
            )}
          </div>
        ) : (
          <div className="flex items-start gap-2 p-4">
            <span className="mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full bg-success-soft">
              <Check className="size-3 text-success-hover" strokeWidth={2} />
            </span>
            <p className="text-xs leading-5 text-muted-foreground">
              চমৎকার! সব তথ্য দেওয়া হয়েছে — এখন প্রোডাক্ট জমা দিতে পারেন।
            </p>
          </div>
        )}
      </div>
    </aside>
  );
}
