"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { Pencil, Plus, Trash2, X } from "lucide-react";
import {
  saveAttributeAction,
  deleteAttributeAction,
  type AdminCategoryState,
} from "@/lib/actions/admin-category";
import {
  ATTRIBUTE_INPUT_TYPES,
  ATTRIBUTE_INPUT_TYPE_LABELS,
  readValidationConfig,
  type AttributeInputType,
} from "@/lib/attributes";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export type AdminAttributeRow = {
  id: string;
  name: string;
  displayName: string;
  inputType: string;
  isRequired: boolean;
  isFilterable: boolean;
  isVisible: boolean;
  defaultValue: string | null;
  validationConfig: unknown;
  sortOrder: number;
  options: { id: string; label: string; value: string; sortOrder: number }[];
};

type OptionDraft = { id?: string; label: string; value: string };

const OPTION_TYPES = new Set(["DROPDOWN", "MULTI_SELECT"]);

function AttributeForm({
  categoryId,
  attribute,
  onDone,
}: {
  categoryId: string;
  attribute?: AdminAttributeRow;
  onDone?: () => void;
}) {
  const [state, formAction, pending] = useActionState<AdminCategoryState, FormData>(
    saveAttributeAction.bind(null, categoryId),
    {}
  );

  const cfg = readValidationConfig(attribute?.validationConfig);
  const [inputType, setInputType] = useState<AttributeInputType>(
    (ATTRIBUTE_INPUT_TYPES as readonly string[]).includes(attribute?.inputType ?? "")
      ? (attribute!.inputType as AttributeInputType)
      : "TEXT"
  );
  const [options, setOptions] = useState<OptionDraft[]>(
    attribute?.options.map((o) => ({ id: o.id, label: o.label, value: o.value })) ?? []
  );
  const [min, setMin] = useState(cfg.min != null ? String(cfg.min) : "");
  const [max, setMax] = useState(cfg.max != null ? String(cfg.max) : "");
  const [minLength, setMinLength] = useState(cfg.minLength != null ? String(cfg.minLength) : "");
  const [maxLength, setMaxLength] = useState(cfg.maxLength != null ? String(cfg.maxLength) : "");
  const [pattern, setPattern] = useState(cfg.pattern ?? "");
  const [units, setUnits] = useState((cfg.units ?? []).join(", "));
  const [isVisible, setIsVisible] = useState(attribute?.isVisible ?? true);

  // সফলভাবে সেভ হলে নতুন ফর্ম খালি / এডিট ফর্ম বন্ধ
  useEffect(() => {
    if (state.message && !state.errors) onDone?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  const needsOptions = OPTION_TYPES.has(inputType);

  const validationConfig = (() => {
    const out: Record<string, unknown> = {};
    if (min.trim() !== "" && Number.isFinite(Number(min))) out.min = Number(min);
    if (max.trim() !== "" && Number.isFinite(Number(max))) out.max = Number(max);
    if (minLength.trim() !== "" && Number.isFinite(Number(minLength))) out.minLength = Number(minLength);
    if (maxLength.trim() !== "" && Number.isFinite(Number(maxLength))) out.maxLength = Number(maxLength);
    if (pattern.trim()) out.pattern = pattern.trim();
    const unitList = units
      .split(",")
      .map((u) => u.trim())
      .filter(Boolean);
    if (unitList.length) out.units = unitList;
    return JSON.stringify(out);
  })();

  const numericType = inputType === "NUMBER" || inputType === "MEASUREMENT";

  return (
    <form action={formAction} className="space-y-4 rounded-xl border bg-card p-4">
      {attribute && <input type="hidden" name="attributeId" value={attribute.id} />}
      <input type="hidden" name="options" value={JSON.stringify(options)} />
      <input type="hidden" name="validationConfig" value={validationConfig} />

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor="attr-displayName">প্রদর্শিত নাম</Label>
          <Input
            id="attr-displayName"
            name="displayName"
            placeholder="যেমন: ব্র্যান্ড"
            defaultValue={attribute?.displayName ?? ""}
          />
        </div>
        <div>
          <Label htmlFor="attr-name">মেশিন নাম (ঐচ্ছিক)</Label>
          <Input
            id="attr-name"
            name="name"
            placeholder="যেমন: brand — খালি রাখলে স্বয়ংক্রিয়"
            defaultValue={attribute?.name ?? ""}
          />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <Label htmlFor="attr-inputType">ইনপুট টাইপ</Label>
          <select
            id="attr-inputType"
            name="inputType"
            value={inputType}
            onChange={(e) => setInputType(e.target.value as AttributeInputType)}
            className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
          >
            {ATTRIBUTE_INPUT_TYPES.map((type) => (
              <option key={type} value={type}>
                {ATTRIBUTE_INPUT_TYPE_LABELS[type]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <Label htmlFor="attr-defaultValue">ডিফল্ট মান (ঐচ্ছিক)</Label>
          <Input
            id="attr-defaultValue"
            name="defaultValue"
            defaultValue={attribute?.defaultValue ?? ""}
          />
        </div>
        <div>
          <Label htmlFor="attr-sortOrder">ক্রম (sortOrder)</Label>
          <Input
            id="attr-sortOrder"
            name="sortOrder"
            type="number"
            step="1"
            defaultValue={attribute?.sortOrder ?? 0}
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-4 text-sm">
        <label className="flex items-center gap-2">
          <input type="hidden" name="isRequired" value="false" />
          <input
            type="checkbox"
            name="isRequired"
            value="true"
            defaultChecked={attribute?.isRequired ?? false}
            className="size-4 accent-primary"
          />
          আবশ্যক
        </label>
        <label className="flex items-center gap-2">
          <input type="hidden" name="isVisible" value="false" />
          <input
            type="checkbox"
            name="isVisible"
            value="true"
            checked={isVisible}
            onChange={(e) => setIsVisible(e.target.checked)}
            className="size-4 accent-primary"
          />
          সেলারকে দেখানো হবে
        </label>
        <label className="flex items-center gap-2">
          <input type="hidden" name="isFilterable" value="false" />
          <input
            type="checkbox"
            name="isFilterable"
            value="true"
            defaultChecked={attribute?.isFilterable ?? false}
            className="size-4 accent-primary"
          />
          ফিল্টারে ব্যবহারযোগ্য
        </label>
      </div>

      {needsOptions && (
        <div className="space-y-2 rounded-lg bg-muted/40 p-3">
          <p className="text-sm font-medium">অপশন তালিকা</p>
          {options.map((option, index) => (
            <div key={option.id ?? `new-${index}`} className="flex items-center gap-2">
              <Input
                aria-label="অপশনের লেবেল"
                placeholder="লেবেল (যেমন: Samsung)"
                value={option.label}
                onChange={(e) => {
                  const label = e.target.value;
                  setOptions((prev) =>
                    prev.map((o, i) =>
                      i === index
                        ? { ...o, label, value: o.id ? o.value : label.trim() }
                        : o
                    )
                  );
                }}
              />
              <Input
                aria-label="অপশনের মান"
                placeholder="মান (যেমন: samsung)"
                value={option.value}
                onChange={(e) => {
                  const value = e.target.value;
                  setOptions((prev) =>
                    prev.map((o, i) => (i === index ? { ...o, value } : o))
                  );
                }}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="অপশন মুছুন"
                className="shrink-0 text-destructive"
                onClick={() => setOptions((prev) => prev.filter((_, i) => i !== index))}
              >
                <X className="size-4" strokeWidth={1.75} />
              </Button>
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setOptions((prev) => [...prev, { label: "", value: "" }])}
          >
            <Plus className="size-4" strokeWidth={1.75} />
            অপশন যোগ করুন
          </Button>
        </div>
      )}

      <details className="rounded-lg border p-3">
        <summary className="cursor-pointer text-sm font-medium">ভ্যালিডেশন সেটিংস (ঐচ্ছিক)</summary>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {numericType && (
            <>
              <div>
                <Label htmlFor="attr-min">সর্বনিম্ন মান</Label>
                <Input id="attr-min" type="number" value={min} onChange={(e) => setMin(e.target.value)} />
              </div>
              <div>
                <Label htmlFor="attr-max">সর্বোচ্চ মান</Label>
                <Input id="attr-max" type="number" value={max} onChange={(e) => setMax(e.target.value)} />
              </div>
            </>
          )}
          {(inputType === "TEXT" || inputType === "COLOR") && (
            <>
              <div>
                <Label htmlFor="attr-minLength">সর্বনিম্ন অক্ষর</Label>
                <Input
                  id="attr-minLength"
                  type="number"
                  value={minLength}
                  onChange={(e) => setMinLength(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="attr-maxLength">সর্বোচ্চ অক্ষর</Label>
                <Input
                  id="attr-maxLength"
                  type="number"
                  value={maxLength}
                  onChange={(e) => setMaxLength(e.target.value)}
                />
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor="attr-pattern">Regex প্যাটার্ন</Label>
                <Input
                  id="attr-pattern"
                  placeholder="যেমন: ^[A-Za-z0-9 ]+$"
                  value={pattern}
                  onChange={(e) => setPattern(e.target.value)}
                />
              </div>
            </>
          )}
          {inputType === "MEASUREMENT" && (
            <div className="sm:col-span-2">
              <Label htmlFor="attr-units">এককসমূহ (কমা দিয়ে আলাদা)</Label>
              <Input
                id="attr-units"
                placeholder="kg, g, cm, inch"
                value={units}
                onChange={(e) => setUnits(e.target.value)}
              />
            </div>
          )}
        </div>
      </details>

      <div className="flex items-center gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? "সংরক্ষণ হচ্ছে..." : attribute ? "অ্যাট্রিবিউট আপডেট করুন" : "অ্যাট্রিবিউট যোগ করুন"}
        </Button>
        {onDone && (
          <Button type="button" variant="outline" onClick={onDone}>
            বাতিল
          </Button>
        )}
      </div>

      {state.message && (
        <p className={cn("text-sm", state.errors ? "text-destructive" : "text-success")}>
          {state.message}
        </p>
      )}
    </form>
  );
}

export function AttributeManager({
  categoryId,
  attributes,
}: {
  categoryId: string;
  attributes: AdminAttributeRow[];
}) {
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">অ্যাট্রিবিউট ({attributes.length})</h2>
        {!adding && (
          <Button type="button" size="sm" onClick={() => setAdding(true)}>
            <Plus className="size-4" strokeWidth={1.75} />
            নতুন অ্যাট্রিবিউট
          </Button>
        )}
      </div>

      {adding && (
        <AttributeForm
          categoryId={categoryId}
          onDone={() => setAdding(false)}
        />
      )}

      {attributes.length === 0 && !adding && (
        <p className="rounded-xl border bg-card p-6 text-center text-sm text-muted-foreground">
          এই ক্যাটাগরিতে এখনো কোনো অ্যাট্রিবিউট নেই — উপরের বাটন থেকে যোগ করুন
        </p>
      )}

      <ul className="space-y-2">
        {attributes.map((attr) => (
          <li key={attr.id}>
            {editingId === attr.id ? (
              <AttributeForm
                categoryId={categoryId}
                attribute={attr}
                onDone={() => setEditingId(null)}
              />
            ) : (
              <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border bg-card p-4">
                <div className="min-w-0 space-y-1">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                    {attr.displayName}
                    <span className="text-xs font-normal text-muted-foreground">({attr.name})</span>
                    <Badge variant="secondary" className="text-[10px]">
                      {ATTRIBUTE_INPUT_TYPE_LABELS[attr.inputType as AttributeInputType] ?? attr.inputType}
                    </Badge>
                    {attr.isRequired && (
                      <Badge variant="outline" className="text-[10px]">
                        আবশ্যক
                      </Badge>
                    )}
                    {!attr.isVisible && (
                      <Badge variant="outline" className="text-[10px]">
                        লুকানো
                      </Badge>
                    )}
                    {attr.isFilterable && (
                      <Badge variant="outline" className="text-[10px]">
                        ফিল্টার
                      </Badge>
                    )}
                  </p>
                  {OPTION_TYPES.has(attr.inputType) && (
                    <p className="text-xs text-muted-foreground">
                      অপশন: {attr.options.map((o) => o.label).join(", ") || "—"}
                    </p>
                  )}
                  {attr.defaultValue && (
                    <p className="text-xs text-muted-foreground">ডিফল্ট: {attr.defaultValue}</p>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setEditingId(attr.id)}
                  >
                    <Pencil className="size-4" strokeWidth={1.75} />
                    এডিট
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={busyId === attr.id}
                    className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                    onClick={() => {
                      if (!window.confirm(`“${attr.displayName}” মুছে ফেলবেন? প্রোডাক্টের সংরক্ষিত মানও মুছে যাবে।`)) return;
                      setBusyId(attr.id);
                      startTransition(async () => {
                        try {
                          await deleteAttributeAction(categoryId, attr.id);
                        } finally {
                          setBusyId(null);
                        }
                      });
                    }}
                  >
                    <Trash2 className="size-4" strokeWidth={1.75} />
                    মুছুন
                  </Button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
