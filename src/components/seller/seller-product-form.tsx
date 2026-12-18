"use client";

import { useTranslations } from "next-intl";
import { useActionState, useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import Link from "next/link";
import {
  createSellerProduct,
  updateSellerProduct,
  type SellerState,
} from "@/lib/actions/seller";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ImageUrlInput } from "@/components/shared/image-url-input";
import { CategoryPicker, type PickerCategory } from "@/components/shared/category-picker";
import {
  ProductPreview,
  PreviewDeviceToggle,
  type PreviewDevice,
  type PreviewEdit,
} from "@/components/admin/product-preview";
import { cn } from "@/lib/utils";
import { Eye, EyeOff, ChevronDown, Check } from "lucide-react";

type CategoryOption = PickerCategory;

type ProductDefaults = {
  title: string;
  description: string;
  price: string;
  compareAtPrice: string;
  stock: string;
  imageUrls: string;
  categoryId: string;
  weight?: string;
  colors?: string[];
  sizes?: string[];
  colorImages?: Record<string, string>;
  sizeImages?: Record<string, string>;
};

const PREVIEW_HIDDEN_KEY = "seller:productPreviewHidden";

const COLOR_OPTIONS = [
  "কালো",
  "সাদা",
  "লাল",
  "নীল",
  "সবুজ",
  "হলুদ",
  "গোলাপি",
  "ধূসর",
  "বাদামি",
  "নেভি",
  "মেরুন",
  "অফ-হোয়াইট",
];

const SIZE_OPTIONS = ["XS", "S", "M", "L", "XL", "XXL", "৩৬", "৩৮", "৪০", "৪২", "ফ্রি সাইজ"];

// কালার/সাইজ চিপ — ক্লিক করলে বাছাই হয় বা বাদ যায়
function OptionChip({
  label,
  selected,
  onToggle,
}: {
  label: string;
  selected: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={selected}
      className={cn(
        "inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-sm transition-colors",
        selected
          ? "border-primary bg-primary text-primary-foreground font-semibold"
          : "border-border bg-background text-foreground/80 hover:border-primary/40 hover:bg-muted"
      )}
    >
      {label}
      {selected && <span aria-hidden>×</span>}
    </button>
  );
}

function toLines(text: string) {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

type WeightUnit = "kg" | "g";

// ডাটাবেসে ওজন সবসময় কেজিতে (Decimal(8,3)) থাকে — গ্রাম দিলে কেজিতে ভেঙে পাঠানো হয়
function weightToKg(value: string, unit: WeightUnit) {
  const raw = value.trim();
  if (!raw) return "";
  if (unit === "kg") return raw;
  const grams = Number(raw);
  if (!Number.isFinite(grams)) return raw;
  return String(Number((grams / 1000).toFixed(3)));
}

export function SellerProductForm({
  categories,
  defaults,
  productId,
  stockReadOnly = false,
}: {
  categories: CategoryOption[];
  defaults?: ProductDefaults;
  productId?: string;
  /** ভ্যারিয়েন্টযুক্ত প্রোডাক্টে স্টক ভ্যারিয়েন্ট থেকে আসে — ফর্মে বদলানো যায় না */
  stockReadOnly?: boolean;
}) {
  const action = productId
    ? updateSellerProduct.bind(null, productId)
    : createSellerProduct;
  const [state, formAction, pending] = useActionState<SellerState, FormData>(action, {});

  const t = useTranslations("SellerProductForm");
  const [values, setValues] = useState({
    title: defaults?.title ?? "",
    categoryId: defaults?.categoryId ?? "",
    price: defaults?.price ?? "",
    compareAtPrice: defaults?.compareAtPrice ?? "",
    stock: defaults?.stock ?? "",
    weight: defaults?.weight ?? "",
    imageUrls: defaults?.imageUrls ?? "",
    description: defaults?.description ?? "",
  });
  const [submitted, setSubmitted] = useState(false);
  // ক্লায়েন্ট-সাইড চেক — সাবমিটের পর যেকোনো ঘর খালি/অসম্পূর্ণ হলে চারপাশে লাল রিং দেখানো হয়
  // (নতুন প্রোডাক্ট পেজে ক্যাটাগরি, দাম, আগের দাম, স্টক, বিবরণ, ছবি — সবই আবশ্যক)
  const [clientErrors, setClientErrors] = useState<Record<string, string>>({});
  const hasErrors = submitted || Object.keys(clientErrors).length > 0;
  const invalid = {
    title:
      !!state.errors?.title ||
      !!clientErrors.title ||
      (hasErrors && values.title.trim().length < 3),
    categoryId:
      !!state.errors?.categoryId ||
      !!clientErrors.categoryId ||
      (hasErrors && !values.categoryId),
    price:
      !!state.errors?.price ||
      !!clientErrors.price ||
      (hasErrors && !values.price.trim()),
    compareAtPrice:
      !!state.errors?.compareAtPrice ||
      !!clientErrors.compareAtPrice ||
      (hasErrors && !values.compareAtPrice.trim()),
    stock:
      !!state.errors?.stock ||
      !!clientErrors.stock ||
      (hasErrors && !stockReadOnly && !values.stock.trim()),
    weight: !!state.errors?.weight || !!clientErrors.weight,
    description:
      !!state.errors?.description ||
      !!clientErrors.description ||
      (hasErrors && values.description.trim().length < 10),
    imageUrls: !!state.errors?.imageUrls || !!clientErrors.imageUrls,
  };
  // প্রতিটি ঘরের নিচে দেখানোর মেসেজ — সার্ভার এরর আগে, না থাকলে ক্লায়েন্ট এরর
  const errorFor = (field: keyof typeof invalid, fallbackKey: string) =>
    state.errors?.[field]?.[0] ?? (invalid[field] ? clientErrors[field] ?? t(fallbackKey) : undefined);
  // ওজনের একক — কেজি বা গ্রাম; সাবমিটের সময় কেজিতে রূপান্তর হয়
  const [weightUnit, setWeightUnit] = useState<WeightUnit>("kg");
  const [unitOpen, setUnitOpen] = useState(false);
  const unitRef = useRef<HTMLDivElement>(null);
  const weightKg = weightToKg(values.weight, weightUnit);

  function changeWeightUnit(next: WeightUnit) {
    if (next === weightUnit) return;
    setValues((prev) => {
      const raw = prev.weight.trim();
      if (!raw) return prev;
      const n = Number(raw);
      if (!Number.isFinite(n)) return prev;
      const converted = next === "g" ? n * 1000 : n / 1000;
      return { ...prev, weight: String(Number(converted.toFixed(3))) };
    });
    setWeightUnit(next);
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    const errors: Record<string, string> = {};
    if (values.title.trim().length < 3) errors.title = t("titleRequired");
    if (!values.categoryId) errors.categoryId = t("categoryRequired");
    if (!values.price.trim()) errors.price = t("priceRequired");
    if (!values.compareAtPrice.trim()) errors.compareAtPrice = t("compareRequired");
    if (!values.stock.trim()) errors.stock = t("stockRequired");
    if (values.description.trim().length < 10) errors.description = t("descriptionRequired");
    if (!values.imageUrls.trim()) errors.imageUrls = t("imageRequired");
    setClientErrors(errors);
    if (Object.keys(errors).length > 0) {
      e.preventDefault();
      setSubmitted(true);
    }
  }

  useEffect(() => {
    if (!productId && state.message && !state.errors) {
      setValues({
        title: "",
        categoryId: "",
        price: "",
        compareAtPrice: "",
        stock: "",
        weight: "",
        imageUrls: "",
        description: "",
      });
      setWeightUnit("kg");
      setUnitOpen(false);
      setSubmitted(false);
      setClientErrors({});
    }
  }, [state, productId]);


  const [colors, setColors] = useState<string[]>(defaults?.colors ?? []);
  const [sizes, setSizes] = useState<string[]>(defaults?.sizes ?? []);
  const [customColor, setCustomColor] = useState("");
  const [customSize, setCustomSize] = useState("");
  const [colorImages, setColorImages] = useState<Record<string, string>>(
    defaults?.colorImages ?? {}
  );
  const [sizeImages, setSizeImages] = useState<Record<string, string>>(defaults?.sizeImages ?? {});
  const imageOptions = toLines(values.imageUrls);

  function toggle(list: string[], value: string) {
    return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
  }

  function addCustom(
    value: string,
    setList: Dispatch<SetStateAction<string[]>>,
    clear: () => void
  ) {
    const item = value.trim();
    if (!item) return;
    setList((prev) => (prev.includes(item) ? prev : [...prev, item]));
    clear();
  }

  const [device, setDevice] = useState<PreviewDevice>("desktop");
  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (unitRef.current && !unitRef.current.contains(e.target as Node)) setUnitOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);
  const [showPreview, setShowPreview] = useState(true);
  const savedLoaded = useRef(false);
  useEffect(() => {
    if (!savedLoaded.current) {
      savedLoaded.current = true;
      try {
        setShowPreview(localStorage.getItem(PREVIEW_HIDDEN_KEY) !== "1");
      } catch {
        /* ignore */
      }
      return;
    }
    try {
      localStorage.setItem(PREVIEW_HIDDEN_KEY, showPreview ? "0" : "1");
    } catch {
      /* ignore */
    }
  }, [showPreview]);

  const previewCategory = categories.find((c) => c.id === values.categoryId);

  function applyPreviewEdit(patch: PreviewEdit) {
    setValues((prev) => ({
      ...prev,
      ...(patch.title !== undefined ? { title: patch.title } : null),
      ...(patch.price !== undefined ? { price: patch.price } : null),
      ...(patch.description !== undefined ? { description: patch.description } : null),
      ...(patch.imageUrls !== undefined ? { imageUrls: patch.imageUrls.join("\n") } : null),
    }));
  }

  return (
    <form action={formAction} onSubmit={handleSubmit} noValidate className="space-y-5 rounded-xl border bg-card p-6">
      <div className="mb-6 flex flex-wrap items-center justify-end gap-3">
        <div className="flex items-center gap-2">
          {showPreview && <PreviewDeviceToggle value={device} onChange={setDevice} />}
          <button
            type="button"
            onClick={() => setShowPreview((v) => !v)}
            aria-pressed={!showPreview}
            aria-label={showPreview ? t("hidePreview") : t("showPreview")}
            title={showPreview ? t("hidePreview") : t("showPreview")}
            className="flex size-9 items-center justify-center rounded-lg border bg-card transition-colors text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            {showPreview ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
      </div>

      <section
        className={cn(
          "mb-6 rounded-xl border bg-muted/30 p-3 sm:p-4",
          !showPreview && "hidden"
        )}
      >
        <div
          className={cn(
            "mx-auto rounded-xl border bg-card p-3 transition-all sm:p-4",
            device === "mobile" && "max-w-[360px]",
            device === "tablet" && "max-w-[700px]"
          )}
        >
          <ProductPreview
            device={device}
            values={{
              title: values.title,
              categoryName: previewCategory?.name ?? "",
              price: values.price,
              compareAtPrice: values.compareAtPrice,
              stock: values.stock,
              imageUrls: toLines(values.imageUrls),
              description: values.description,
              isFlashSale: false,
              flashSalePrice: "",
            }}
            onChange={applyPreviewEdit}
          />
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Input
            id="title"
            name="title"
            value={values.title}
            onChange={(e) => setValues((prev) => ({ ...prev, title: e.target.value }))}
            maxLength={100}
            placeholder={t("titlePlaceholder")}
            aria-invalid={invalid.title}
          />
          {errorFor("title", "titleRequired") && (
            <p className="text-xs text-destructive">{errorFor("title", "titleRequired")}</p>
          )}
        </div>

        <div className="space-y-2">
          <CategoryPicker
            id="categoryId"
            categories={categories}
            value={values.categoryId}
            onChange={(next) => setValues((prev) => ({ ...prev, categoryId: next }))}
            placeholder={t("category")}
            invalid={invalid.categoryId}
          />
          {/* ফর্ম অ্যাকশনের জন্য — পিকারের বাটন নিজে মান পাঠায় না */}
          <input type="hidden" name="categoryId" value={values.categoryId} />
          {errorFor("categoryId", "categoryRequired") && (
            <p className="text-xs text-destructive">{errorFor("categoryId", "categoryRequired")}</p>
          )}

        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-2">
          <Input
            id="price"
            name="price"
            type="number"
            min="0"
            step="0.01"
            value={values.price}
            onChange={(e) => setValues((prev) => ({ ...prev, price: e.target.value }))}
            placeholder={t("pricePlaceholder")}
            aria-invalid={invalid.price}
          />
          {errorFor("price", "priceRequired") && (
            <p className="text-xs text-destructive">{errorFor("price", "priceRequired")}</p>
          )}
        </div>
        <div className="space-y-2">
          <Input
            id="compareAtPrice"
            name="compareAtPrice"
            type="number"
            min="0"
            step="0.01"
            value={values.compareAtPrice}
            onChange={(e) => setValues((prev) => ({ ...prev, compareAtPrice: e.target.value }))}
            placeholder={t("comparePlaceholder")}
            aria-invalid={invalid.compareAtPrice}
          />
          {errorFor("compareAtPrice", "compareRequired") && (
            <p className="text-xs text-destructive">{errorFor("compareAtPrice", "compareRequired")}</p>
          )}
        </div>
        <div className="space-y-2">
          <Input
            id="stock"
            name="stock"
            type="number"
            min="0"
            step="1"
            value={values.stock}
            readOnly={stockReadOnly}
            onChange={(e) => setValues((prev) => ({ ...prev, stock: e.target.value }))}
            placeholder={t("stockPlaceholder")}
            aria-invalid={invalid.stock}
          />
          {errorFor("stock", "stockRequired") && (
            <p className="text-xs text-destructive">{errorFor("stock", "stockRequired")}</p>
          )}
          {stockReadOnly && (
            <p className="text-xs text-muted-foreground">
              {t("variantStockNote")}
            </p>
          )}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-2 sm:col-span-2">
          {/* আসল ওজন (কেজি) হিডেন ইনপুটে যায় — সার্ভার/ডাটাবেস লজিক আগের মতোই থাকে */}
          <input type="hidden" name="weight" value={weightKg} />
          <div className="flex items-center gap-2">
            <Input
              id="weight"
              type="number"
              min="0"
              step={weightUnit === "g" ? "1" : "0.001"}
              inputMode="decimal"
              value={values.weight}
              onChange={(e) => setValues((prev) => ({ ...prev, weight: e.target.value }))}
              placeholder={
                weightUnit === "g" ? t("weightGramPlaceholder") : t("weightPlaceholder")
              }
              aria-label={weightUnit === "g" ? t("weightGramPlaceholder") : t("weightPlaceholder")}
              aria-invalid={!!state.errors?.weight}
            />
            <div
              ref={unitRef}
              className="relative shrink-0"
              onKeyDown={(e) => {
                if (e.key === "Escape") setUnitOpen(false);
              }}
            >
              <button
                type="button"
                id="weightUnit"
                aria-haspopup="listbox"
                aria-expanded={unitOpen}
                aria-label={t("weightUnitLabel")}
                onClick={() => setUnitOpen((v) => !v)}
                className={cn(
                  "flex h-8 w-24 items-center justify-between gap-1 rounded-lg border bg-card px-3 text-sm transition-colors focus:outline-none focus-visible:ring-2",
                  unitOpen
                    ? "border-primary ring-2 ring-primary/20"
                    : "border-input hover:border-primary/40"
                )}
              >
                <span>{weightUnit === "kg" ? t("unitKg") : t("unitGram")}</span>
                <ChevronDown
                  className={cn(
                    "size-4 shrink-0 text-muted-foreground transition-transform duration-150 ease-out",
                    unitOpen && "rotate-180"
                  )}
                  strokeWidth={1.75}
                />
              </button>
              {unitOpen && (
                <ul
                  role="listbox"
                  aria-label={t("weightUnitLabel")}
                  className="absolute right-0 z-50 mt-1.5 w-full overflow-hidden rounded-lg border bg-card p-1 shadow-lg"
                >
                  {(["kg", "g"] as const).map((unit) => {
                    const active = weightUnit === unit;
                    return (
                      <li key={unit} role="option" aria-selected={active}>
                        <button
                          type="button"
                          onClick={() => {
                            changeWeightUnit(unit);
                            setUnitOpen(false);
                          }}
                          className={cn(
                            "flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-sm transition-colors",
                            active
                              ? "bg-primary font-semibold text-primary-foreground"
                              : "text-foreground hover:bg-primary/10"
                          )}
                        >
                          {unit === "kg" ? t("unitKg") : t("unitGram")}
                          {active && <Check className="size-4 shrink-0" strokeWidth={1.75} />}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
          {state.errors?.weight?.[0] && (
            <p className="text-xs text-destructive">{state.errors.weight[0]}</p>
          )}
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <p className="text-sm font-medium">{t("colors")}</p>
          <input type="hidden" name="colors" value={colors.join(",")} />
          <div className="flex flex-wrap gap-1.5">
            {Array.from(new Set([...COLOR_OPTIONS, ...colors])).map((color) => (
              <OptionChip
                key={color}
                label={color}
                selected={colors.includes(color)}
                onToggle={() => setColors((prev) => toggle(prev, color))}
              />
            ))}
          </div>
          <div className="flex gap-2">
            <Input
              value={customColor}
              onChange={(e) => setCustomColor(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addCustom(customColor, setColors, () => setCustomColor(""));
                }
              }}
              placeholder={t("otherColor")}
            />
            <Button
              type="button"
              variant="outline"
              onClick={() => addCustom(customColor, setColors, () => setCustomColor(""))}
            >
              {t("add")}
            </Button>
          </div>

          <input type="hidden" name="colorImages" value={JSON.stringify(colorImages)} />
          {colors.length > 0 && imageOptions.length > 0 && (
            <div className="space-y-2 rounded-lg bg-muted/40 p-3">
              <p className="text-xs text-muted-foreground">
                {t("colorImageHint")}
              </p>
              {colors.map((color) => (
                <div key={color} className="flex items-start gap-2">
                  <span className="w-20 shrink-0 pt-1 text-sm">{color}</span>
                  <div className="flex flex-wrap gap-1.5">
                    {imageOptions.map((url) => (
                      <button
                        key={url}
                        type="button"
                        onClick={() =>
                          setColorImages((prev) => ({
                            ...prev,
                            [color]: prev[color] === url ? "" : url,
                          }))
                        }
                        aria-pressed={colorImages[color] === url}
                        className={cn(
                          "size-11 overflow-hidden rounded-md border-2 transition-colors",
                          colorImages[color] === url
                            ? "border-primary"
                            : "border-transparent hover:border-primary/40"
                        )}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={url} alt="" className="size-full object-cover" />
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-2">
          <p className="text-sm font-medium">{t("sizes")}</p>
          <input type="hidden" name="sizes" value={sizes.join(",")} />
          <div className="flex flex-wrap gap-1.5">
            {Array.from(new Set([...SIZE_OPTIONS, ...sizes])).map((size) => (
              <OptionChip
                key={size}
                label={size}
                selected={sizes.includes(size)}
                onToggle={() => setSizes((prev) => toggle(prev, size))}
              />
            ))}
          </div>
          <div className="flex gap-2">
            <Input
              value={customSize}
              onChange={(e) => setCustomSize(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addCustom(customSize, setSizes, () => setCustomSize(""));
                }
              }}
              placeholder={t("otherSize")}
            />
            <Button
              type="button"
              variant="outline"
              onClick={() => addCustom(customSize, setSizes, () => setCustomSize(""))}
            >
              {t("add")}
            </Button>
          </div>

          <input type="hidden" name="sizeImages" value={JSON.stringify(sizeImages)} />
          {sizes.length > 0 && imageOptions.length > 0 && (
            <div className="space-y-2 rounded-lg bg-muted/40 p-3">
              <p className="text-xs text-muted-foreground">
                {t("sizeImageHint")}
              </p>
              {sizes.map((size) => (
                <div key={size} className="flex items-start gap-2">
                  <span className="w-20 shrink-0 pt-1 text-sm">{size}</span>
                  <div className="flex flex-wrap gap-1.5">
                    {imageOptions.map((url) => (
                      <button
                        key={url}
                        type="button"
                        onClick={() =>
                          setSizeImages((prev) => ({
                            ...prev,
                            [size]: prev[size] === url ? "" : url,
                          }))
                        }
                        aria-pressed={sizeImages[size] === url}
                        className={cn(
                          "size-11 overflow-hidden rounded-md border-2 transition-colors",
                          sizeImages[size] === url
                            ? "border-primary"
                            : "border-transparent hover:border-primary/40"
                        )}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={url} alt="" className="size-full object-cover" />
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="space-y-2">
        <Textarea
          id="description"
          name="description"
          rows={4}
          value={values.description}
          onChange={(e) => setValues((prev) => ({ ...prev, description: e.target.value }))}
          placeholder={t("descriptionPlaceholder")}
          aria-invalid={invalid.description}
        />
        {errorFor("description", "descriptionRequired") && (
          <p className="text-xs text-destructive">{errorFor("description", "descriptionRequired")}</p>
        )}
      </div>

      <ImageUrlInput
        id="imageUrls"
        name="imageUrls"
        value={values.imageUrls}
        onValueChange={(v) => setValues((prev) => ({ ...prev, imageUrls: v }))}
        uploadOnly
        invalid={invalid.imageUrls}
        error={errorFor("imageUrls", "imageRequired")}
      />

      <div className="flex items-center gap-3 pt-1">
        <Button type="submit" disabled={pending}>
          {pending ? t("submitting") : productId ? t("update") : t("create")}
        </Button>
        <Button asChild variant="outline">
          <Link href="/seller/products">{t("cancel")}</Link>
        </Button>
      </div>

      {state.message && !state.errors && (
        <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{state.message}</p>
      )}
    </form>
  );
}
