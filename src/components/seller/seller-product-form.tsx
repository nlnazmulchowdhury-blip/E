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
import {
  ProductPreview,
  PreviewDeviceToggle,
  type PreviewDevice,
  type PreviewEdit,
} from "@/components/admin/product-preview";
import { cn } from "@/lib/utils";
import { Eye, EyeOff, ChevronDown } from "lucide-react";

type CategoryOption = { id: string; name: string };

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

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    const invalid =
      values.title.trim().length < 3 ||
      !values.categoryId ||
      !values.price ||
      !values.compareAtPrice ||
      !values.stock ||
      !values.weight ||
      values.description.trim().length < 10 ||
      !values.imageUrls.trim();
    if (invalid) {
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
      setSubmitted(false);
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
  const [catOpen, setCatOpen] = useState(false);
  const catRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (catRef.current && !catRef.current.contains(e.target as Node)) setCatOpen(false);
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
    <form action={formAction} onSubmit={handleSubmit} className="space-y-5 rounded-xl border bg-card p-6">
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
            aria-invalid={!!state.errors?.title || (submitted && values.title.trim().length < 3)}
          />
        </div>

        <div className="space-y-2">
          <div ref={catRef} className="relative">
            <input type="hidden" name="categoryId" value={values.categoryId} />
            <button
              type="button"
              id="categoryId"
              onClick={() => setCatOpen((v) => !v)}
              className={cn(
                "flex h-10 w-full items-center justify-between rounded-xl border bg-card px-4 text-sm shadow-sm transition focus:outline-none focus:ring-2",
                state.errors?.categoryId || (submitted && !values.categoryId)
                  ? "border-destructive focus:border-destructive focus:ring-destructive/20"
                  : "border-border focus:border-primary focus:ring-primary/20"
              )}
            aria-invalid={!!state.errors?.categoryId || (submitted && !values.categoryId)}
            >
              <span className={values.categoryId ? "text-foreground" : "text-muted-foreground"}>
                {values.categoryId
                  ? categories.find((c) => c.id === values.categoryId)?.name ?? ""
                  : t("category")}
              </span>
              <ChevronDown className="size-4 text-muted-foreground" />
            </button>
            {catOpen && (
              <div className="absolute z-50 mt-2 w-full overflow-hidden rounded-xl border bg-card shadow-lg">
                <div className="max-h-60 overflow-auto py-1">
                  {categories
                    .filter((c) => !c.name.includes("→"))
                    .map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          setValues((prev) => ({ ...prev, categoryId: c.id }));
                          setCatOpen(false);
                        }}
                        className={cn(
                          "block w-full px-4 py-2.5 text-left text-sm transition",
                          values.categoryId === c.id
                            ? "bg-primary text-primary-foreground"
                            : "text-foreground hover:bg-primary/10"
                        )}
                      >
                        {c.name}
                      </button>
                    ))}
                </div>
              </div>
            )}
          </div>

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
            aria-invalid={!!state.errors?.price || (submitted && !values.price)}
          />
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
            aria-invalid={!!state.errors?.compareAtPrice || (submitted && !values.compareAtPrice)}
          />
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
            aria-invalid={!!state.errors?.stock || (submitted && !stockReadOnly && !values.stock)}
          />
          {stockReadOnly && (
            <p className="text-xs text-muted-foreground">
              {t("variantStockNote")}
            </p>
          )}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-2">
          <Input
            id="weight"
            name="weight"
            type="number"
            min="0"
            step="0.001"
            value={values.weight}
            onChange={(e) => setValues((prev) => ({ ...prev, weight: e.target.value }))}
            placeholder={t("weightPlaceholder")}
            aria-invalid={!!state.errors?.weight || (submitted && !values.weight)}
          />
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <p className="text-sm font-medium">{t("colors")}</p>
          <p className="text-xs text-muted-foreground">{t("colorsHint")}</p>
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
          <p className="text-xs text-muted-foreground">{t("sizesHint")}</p>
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
                    aria-invalid={!!state.errors?.description || (submitted && values.description.trim().length < 10)}
        />
      </div>

      <ImageUrlInput
        id="imageUrls"
        name="imageUrls"
        value={values.imageUrls}
        onValueChange={(v) => setValues((prev) => ({ ...prev, imageUrls: v }))}
        uploadOnly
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
