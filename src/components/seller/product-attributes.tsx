"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronDown, ChevronUp } from "lucide-react";
import {
  attributeFieldKey,
  MEASUREMENT_DEFAULT_UNITS,
  parseMultiValue,
  readValidationConfig,
  splitMeasurement,
  type AttributeData,
} from "@/lib/attributes";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export type AttributeInitialValues = Record<
  string,
  { value: string; optionId?: string | null }
>;

function initialValueFor(
  attr: AttributeData,
  initial?: AttributeInitialValues
): string {
  const saved = initial?.[attr.id];
  if (saved) {
    if (attr.inputType === "DROPDOWN") {
      const byId = attr.options.find((o) => o.id === saved.optionId);
      if (byId) return byId.id;
      const byValue = attr.options.find((o) => o.value === saved.value);
      return byValue?.id ?? "";
    }
    if (attr.inputType === "MULTI_SELECT") {
      const values = parseMultiValue(saved.value);
      const ids = values
        .map((v) => attr.options.find((o) => o.value === v)?.id)
        .filter((id): id is string => Boolean(id));
      return JSON.stringify(ids);
    }
    return saved.value;
  }
  if (attr.defaultValue) {
    if (attr.inputType === "DROPDOWN") {
      const byId = attr.options.find((o) => o.id === attr.defaultValue);
      if (byId) return byId.id;
      const byValue = attr.options.find((o) => o.value === attr.defaultValue);
      return byValue?.id ?? "";
    }
    return attr.defaultValue;
  }
  if (attr.inputType === "BOOLEAN") return "false";
  return "";
}

/**
 * ক্যাটাগরি অনুযায়ী DB থেকে আসা ডাইনামিক অ্যাট্রিবিউট ইনপুটগুলো।
 * প্রতিটি ফিল্ডের নাম attr_<attributeId> — সার্ভার সেই FormData পড়ে যাচাই করে।
 * ক্যাটাগরি বদলালে প্যারেন্ট key বদলে এই কম্পোনেন্ট রিমাউন্ট হয় → মান রিসেট।
 */
export function ProductAttributeFields({
  attributes,
  initial,
  errors,
  onClearError,
  onProgress,
}: {
  attributes: AttributeData[];
  initial?: AttributeInitialValues;
  errors?: Record<string, string[]>;
  onClearError?: (fieldKey: string) => void;
  /** কতটি ঘর পূরণ হয়েছে — Content Score-এ দেখানোর জন্য */
  onProgress?: (filled: number, total: number) => void;
}) {
  const t = useTranslations("SellerProductForm");
  const [state, setState] = useState<Record<string, string>>(() => {
    const out: Record<string, string> = {};
    for (const attr of attributes) out[attr.id] = initialValueFor(attr, initial);
    return out;
  });

  // প্রথমে অল্প কয়েকটি দেখাই; "আরও দেখুন"-এ বাকিগুলো খোলে (দারাজের মতো)
  const [expanded, setExpanded] = useState(false);
  const COLLAPSED_COUNT = 6;

  const visible = attributes.filter((a) => a.isVisible !== false);
  const progressFilled = visible.filter((a) =>
    a.inputType === "BOOLEAN" ? state[a.id] === "true" : (state[a.id] ?? "").trim().length > 0
  ).length;
  useEffect(() => {
    onProgress?.(progressFilled, visible.length);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [progressFilled, visible.length]);
  if (visible.length === 0) return null;

  function setValue(attrId: string, value: string) {
    setState((prev) => ({ ...prev, [attrId]: value }));
    onClearError?.(attributeFieldKey(attrId));
  }

  function isFilled(attr: AttributeData, value: string) {
    if (attr.inputType === "BOOLEAN") return value === "true";
    return value.trim().length > 0;
  }

  const filledCount = visible.filter((a) => isFilled(a, state[a.id] ?? "")).length;
  const totalCount = visible.length;
  const percent = totalCount > 0 ? Math.round((filledCount / totalCount) * 100) : 0;
  const shown = expanded ? visible : visible.slice(0, COLLAPSED_COUNT);
  const hiddenCount = totalCount - shown.length;

  return (
    <div className="space-y-4 rounded-xl border bg-muted/20 p-4">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold">{t("attrsTitle")}</h2>
          <div className="flex items-center gap-3">
            <span className="text-xs font-medium text-muted-foreground">
              {t("attrsFilled", { filled: filledCount, total: totalCount })}
            </span>
            {(totalCount > COLLAPSED_COUNT || expanded) && (
              <button
                type="button"
                onClick={() => setExpanded((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
              >
                {expanded ? t("showLess") : t("showMore")}
                {expanded ? (
                  <ChevronUp className="size-4" strokeWidth={1.8} />
                ) : (
                  <ChevronDown className="size-4" strokeWidth={1.8} />
                )}
              </button>
            )}
          </div>
        </div>
        <div
          className="h-1 w-full overflow-hidden rounded-full bg-muted"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={totalCount}
          aria-valuenow={filledCount}
          aria-label={t("attrsProgress")}
        >
          <div
            className="h-full rounded-full bg-primary transition-all"
            style={{ width: `${percent}%` }}
          />
        </div>
        <p className="text-xs text-muted-foreground">
          {t("attrsHint")}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {shown.map((attr) => {
          const key = attributeFieldKey(attr.id);
          const label = attr.displayName || attr.name;
          const current = state[attr.id] ?? "";
          const error = errors?.[key]?.[0];
          const cfg = readValidationConfig(attr.validationConfig);
          const inputBase = cn(
            "h-10 w-full rounded-md border bg-card px-3 text-sm",
            error ? "border-destructive" : "border-input"
          );

          let control: React.ReactNode = null;
          switch (attr.inputType) {
            case "DROPDOWN":
              control = (
                <select
                  id={key}
                  name={key}
                  value={current}
                  onChange={(e) => setValue(attr.id, e.target.value)}
                  aria-invalid={!!error}
                  className={inputBase}
                  aria-required={attr.isRequired}
                >
                  <option value="">{t("attrsSelect")}</option>
                  {attr.options.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.label}
                    </option>
                  ))}
                </select>
              );
              break;

            case "MULTI_SELECT": {
              const selectedIds = new Set(parseMultiValue(current));
              control = (
                <div className="flex flex-wrap gap-1.5" role="group" aria-label={label}>
                  <input type="hidden" name={key} value={current} />
                  {attr.options.map((o) => {
                    const on = selectedIds.has(o.id);
                    return (
                      <button
                        key={o.id}
                        type="button"
                        aria-pressed={on}
                        onClick={() => {
                          const next = new Set(selectedIds);
                          if (next.has(o.id)) next.delete(o.id);
                          else next.add(o.id);
                          setValue(attr.id, JSON.stringify(Array.from(next)));
                        }}
                        className={cn(
                          "inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-sm transition-colors",
                          on
                            ? "border-primary bg-primary font-semibold text-primary-foreground"
                            : "border-border bg-card text-foreground/80 hover:border-primary/40 hover:bg-muted"
                        )}
                      >
                        {o.label}
                        {on && <span aria-hidden>×</span>}
                      </button>
                    );
                  })}
                </div>
              );
              break;
            }

            case "BOOLEAN":
              control = (
                <label className="flex h-10 cursor-pointer items-center gap-2 text-sm">
                  <input type="hidden" name={key} value="false" />
                  <input
                    type="checkbox"
                    name={key}
                    value="true"
                    checked={current === "true"}
                    onChange={(e) => setValue(attr.id, e.target.checked ? "true" : "false")}
                    className="size-4 accent-primary"
                  />
                  {current === "true" ? t("attrsYes") : t("attrsNo")}
                </label>
              );
              break;

            case "COLOR":
              control = (
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    aria-label={t("attrColorAria", { label })}
                    value={/^#[0-9a-f]{6}$/i.test(current) ? current : "#000000"}
                    onChange={(e) => setValue(attr.id, e.target.value)}
                    className="h-10 w-12 shrink-0 cursor-pointer rounded-md border bg-card p-1"
                  />
                  <Input
                    id={key}
                    name={key}
                    value={current}
                    onChange={(e) => setValue(attr.id, e.target.value)}
                    placeholder="#ff0000"
                    aria-invalid={!!error}
                    aria-required={attr.isRequired}
                  />
                </div>
              );
              break;

            case "DATE":
              control = (
                <Input
                  id={key}
                  name={key}
                  type="date"
                  value={current}
                  onChange={(e) => setValue(attr.id, e.target.value)}
                  aria-invalid={!!error}
                  aria-required={attr.isRequired}
                />
              );
              break;

            case "MEASUREMENT": {
              const { amount, unit } = splitMeasurement(current);
              const units = cfg.units?.length ? cfg.units : MEASUREMENT_DEFAULT_UNITS;
              control = (
                <div className="flex items-center gap-2">
                  <Input
                    id={key}
                    name={key}
                    type="number"
                    min={cfg.min}
                    max={cfg.max}
                    step="any"
                    value={amount}
                    onChange={(e) => setValue(attr.id, e.target.value)}
                    aria-invalid={!!error}
                    aria-required={attr.isRequired}
                  />
                  <select
                    name={`${key}__unit`}
                    value={unit || units[0]}
                    onChange={(e) => {
                      const nextUnit = e.target.value;
                      const nextAmount = splitMeasurement(current).amount;
                      setValue(attr.id, nextAmount ? `${nextAmount} ${nextUnit}` : "");
                    }}
                    aria-label={t("attrUnitAria", { label })}
                    className="h-10 w-24 shrink-0 rounded-md border border-input bg-card px-2 text-sm"
                  >
                    {units.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
              );
              break;
            }

            case "NUMBER":
              control = (
                <Input
                  id={key}
                  name={key}
                  type="number"
                  min={cfg.min}
                  max={cfg.max}
                  step="any"
                  value={current}
                  onChange={(e) => setValue(attr.id, e.target.value)}
                  aria-invalid={!!error}
                  aria-required={attr.isRequired}
                />
              );
              break;

            default:
              control = (
                <Input
                  id={key}
                  name={key}
                  value={current}
                  maxLength={cfg.maxLength}
                  onChange={(e) => setValue(attr.id, e.target.value)}
                  aria-invalid={!!error}
                  aria-required={attr.isRequired}
                />
              );
          }

          return (
            <div key={attr.id} className="space-y-2">
              <label htmlFor={key} className="block text-sm font-medium">
                {label}
                {attr.isRequired && <span className="ml-0.5 text-destructive">*</span>}
              </label>
              {control}
              {error && <p className="text-xs text-destructive">{error}</p>}
            </div>
          );
        })}
      </div>

      {hiddenCount > 0 && !expanded && (
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="w-full rounded-lg border border-dashed py-2 text-sm font-medium text-primary transition-colors hover:bg-primary/5"
        >
          {t("attrsMore", { count: hiddenCount })}
        </button>
      )}
    </div>
  );
}
