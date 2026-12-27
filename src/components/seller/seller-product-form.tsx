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
import { ProductImagesInput } from "@/components/seller/product-images-input";
import {
  ProductAttributeFields,
  type AttributeInitialValues,
} from "@/components/seller/product-attributes";
import {
  parseAttributeValues,
  type AttributeData,
} from "@/lib/attributes";
import { PREVIEW_DRAFT_KEY } from "@/lib/preview-draft";
import { cn } from "@/lib/utils";
import { ChevronDown, Check, Eye } from "lucide-react";
import { Bold, Italic, Underline, List, ListOrdered, AlignLeft, Image as ImageIcon, Maximize2 } from "lucide-react";
import { Undo2, Redo2, Eraser, Table2, Code2, AlignCenter, AlignRight, AlignJustify, Palette } from "lucide-react";
import { ContentScore } from "@/components/seller/content-score";
import { RichTextEditor } from "@/components/seller/rich-text-editor";
import { uploadVideoFile } from "@/lib/upload-image";
import { Loader2, Upload } from "lucide-react";

const RECENT_CATEGORY_KEY = "seller:recentCategories";
const RECENT_CATEGORY_MAX = 5;

type VideoSource = "UPLOAD" | "YOUTUBE" | "MEDIA";

type CategoryOption = PickerCategory;

type ProductDefaults = {
  title: string;
  description: string;
  price: string;
  compareAtPrice: string;
  stock: string;
  imageUrls: string;
  categoryId: string;
  sku?: string;
  weight?: string;
  colors?: string[];
  sizes?: string[];
  colorImages?: Record<string, string>;
  sizeImages?: Record<string, string>;
  highlights?: string;
  videoUrl?: string;
  promotionImageUrl?: string;
  promotionLongImageUrl?: string;
  packageLength?: string;
  packageWidth?: string;
  packageHeight?: string;
  dangerousGoods?: boolean;
  warrantyType?: string;
  warrantyDuration?: string;
  warrantyPolicy?: string;
  returnPolicy?: string;
};

const WARRANTY_DURATIONS = [
  "3 Months",
  "6 Months",
  "7 Months",
  "8 Months",
  "9 Months",
  "10 Months",
  "11 Months",
  "1 Year",
  "2 Years",
  "3 Years",
];

// দারাজের মতো ভাঁজ করা সেকশন কার্ড
function FormSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(true);
  return (
    <section data-form-section className="rounded-xl border bg-card">
      <button
        type="button"
        data-section-toggle
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left"
      >
        <h2 className="text-base font-semibold">{title}</h2>
        <ChevronDown
          className={cn(
            "size-4 shrink-0 text-muted-foreground transition-transform",
            open && "rotate-180"
          )}
          strokeWidth={1.8}
        />
      </button>
      <div data-section-body className={cn("space-y-4 border-t px-4 py-4", !open && "hidden")}>
        {children}
      </div>
    </section>
  );
}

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
  attributes = [],
  initialAttributeValues = {},
}: {
  categories: CategoryOption[];
  defaults?: ProductDefaults;
  productId?: string;
  /** ভ্যারিয়েন্টযুক্ত প্রোডাক্টে স্টক ভ্যারিয়েন্ট থেকে আসে — ফর্মে বদলানো যায় না */
  stockReadOnly?: boolean;
  /** নির্বাচিত ক্যাটাগরির DB-নির্ধারিত অ্যাট্রিবিউট */
  attributes?: AttributeData[];
  /** এডিটে আগের সংরক্ষিত অ্যাট্রিবিউট মান */
  initialAttributeValues?: AttributeInitialValues;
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
    sku: defaults?.sku ?? "",
    highlights: defaults?.highlights ?? "",
    videoUrl: defaults?.videoUrl ?? "",
    promotionImageUrl: defaults?.promotionImageUrl ?? "",
    promotionLongImageUrl: defaults?.promotionLongImageUrl ?? "",
    packageLength: defaults?.packageLength ?? "",
    packageWidth: defaults?.packageWidth ?? "",
    packageHeight: defaults?.packageHeight ?? "",
    warrantyType: defaults?.warrantyType ?? "",
    warrantyDuration: defaults?.warrantyDuration ?? "",
    warrantyPolicy: defaults?.warrantyPolicy ?? "",
    returnPolicy: defaults?.returnPolicy ?? "",
  });
  const [dangerousGoods, setDangerousGoods] = useState(defaults?.dangerousGoods ?? false);
  const [videoSource, setVideoSource] = useState<VideoSource>("UPLOAD");
  const [videoUploading, setVideoUploading] = useState(false);
  const [videoProgress, setVideoProgress] = useState(0);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const videoFileRef = useRef<HTMLInputElement>(null);
  // সম্প্রতি ব্যবহার করা ক্যাটাগরি (localStorage) — ক্যাটাগরির নিচে ছোট চিপ
  const [recentIds, setRecentIds] = useState<string[]>([]);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(RECENT_CATEGORY_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) {
        setRecentIds(parsed.filter((x) => typeof x === "string"));
      }
    } catch {
      /* ignore */
    }
  }, []);
  const recentCategories = recentIds
    .map((id) => categories.find((c) => c.id === id))
    .filter((c): c is CategoryOption => Boolean(c));
  function rememberCategory(id: string) {
    if (!id) return;
    setRecentIds((prev) => {
      const next = [id, ...prev.filter((x) => x !== id)].slice(0, RECENT_CATEGORY_MAX);
      try {
        localStorage.setItem(RECENT_CATEGORY_KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  }
  async function handleVideoUpload(file: File) {
    setVideoUploading(true);
    setVideoProgress(0);
    setVideoError(null);
    try {
      const url = await uploadVideoFile(file, (pct) => setVideoProgress(pct), "products");
      setValues((prev) => ({ ...prev, videoUrl: url }));
    } catch (e) {
      setVideoError(e instanceof Error ? e.message : "ভিডিও আপলোড ব্যর্থ হয়েছে");
    } finally {
      setVideoUploading(false);
    }
  }
  const [attrProgress, setAttrProgress] = useState({ filled: 0, total: attributes.length });
  const [submitted, setSubmitted] = useState(false);
  // ক্যাটাগরি অনুযায়ী ডাইনামিক অ্যাট্রিবিউট — বদলালে আগের মান রিসেট হয় (কনফার্মের পর)
  const [attrDefs, setAttrDefs] = useState<AttributeData[]>(attributes);
  const [attrInitial, setAttrInitial] = useState<AttributeInitialValues>(initialAttributeValues);
  const [attrErrors, setAttrErrors] = useState<Record<string, string[]>>({});
  const [attrLoading, setAttrLoading] = useState(false);
  const [attrResetKey, setAttrResetKey] = useState(0);
  const [pendingCategoryId, setPendingCategoryId] = useState<string | null>(null);
  const [categoryDialogOpen, setCategoryDialogOpen] = useState(false);

  function requestCategoryChange(next: string) {
    if (!next || next === values.categoryId) return;
    setPendingCategoryId(next);
    setCategoryDialogOpen(true);
  }

  async function confirmCategoryChange() {
    const next = pendingCategoryId;
    setCategoryDialogOpen(false);
    if (!next) return;
    setValues((prev) => ({ ...prev, categoryId: next }));
    rememberCategory(next);
    setAttrInitial({});
    setAttrErrors({});
    setAttrResetKey((k) => k + 1);
    setAttrDefs([]);
    setAttrLoading(true);
    try {
      const res = await fetch(`/api/categories/${encodeURIComponent(next)}/attributes`);
      const data = await res.json();
      setAttrDefs(Array.isArray(data.attributes) ? data.attributes : []);
    } catch {
      setAttrDefs([]);
    } finally {
      setAttrLoading(false);
      setPendingCategoryId(null);
    }
  }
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
    // ডাইনামিক অ্যাট্রিবিউটের আবশ্যক/ফরম্যাট চেক — সার্ভারের মতো একই নিয়ম
    let nextAttrErrors: Record<string, string[]> = {};
    if (!attrLoading && attrDefs.length > 0) {
      const parsedAttrs = parseAttributeValues(attrDefs, new FormData(e.currentTarget));
      nextAttrErrors = parsedAttrs.errors;
    }
    setAttrErrors(nextAttrErrors);
    setClientErrors(errors);
    if (Object.keys(errors).length > 0 || Object.keys(nextAttrErrors).length > 0) {
      e.preventDefault();
      setSubmitted(true);
    }
  }

  useEffect(() => {
    if (!productId && state.message && !state.errors) {
      // একই ক্যাটাগরিতে আরেকটি প্রোডাক্ট যোগ করার সুবিধার্থে ক্যাটাগরি রাখা হয়,
      // বাকি ঘর ও অ্যাট্রিবিউটের মান খালি হয়ে যায়
      setValues((prev) => ({
        title: "",
        categoryId: prev.categoryId,
        price: "",
        compareAtPrice: "",
        stock: "",
        weight: "",
        imageUrls: "",
        description: "",
        sku: "",
        highlights: "",
        videoUrl: "",
        promotionImageUrl: "",
        promotionLongImageUrl: "",
        packageLength: "",
        packageWidth: "",
        packageHeight: "",
        warrantyType: "",
        warrantyDuration: "",
        warrantyPolicy: "",
        returnPolicy: "",
      }));
      setDangerousGoods(false);
      setVideoSource("UPLOAD");
      setVideoError(null);
      setWeightUnit("kg");
      setUnitOpen(false);
      setSubmitted(false);
      setClientErrors({});
      setAttrInitial({});
      setAttrErrors({});
      setAttrResetKey((k) => k + 1);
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

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (unitRef.current && !unitRef.current.contains(e.target as Node)) setUnitOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  // প্রিভিউ — ফর্মের মান ড্রাফট হিসেবে সেভ করে নতুন পেজে (/products/preview) খোলে
  const previewCategory = categories.find((c) => c.id === values.categoryId);
  const previewOpened = useRef(false);

  function savePreviewDraft() {
    try {
      localStorage.setItem(
        PREVIEW_DRAFT_KEY,
        JSON.stringify({
          title: values.title,
          categoryName: previewCategory?.name ?? "",
          price: values.price,
          compareAtPrice: values.compareAtPrice,
          stock: values.stock,
          imageUrls: toLines(values.imageUrls),
          videoUrl: values.videoUrl,
          description: values.description,
        })
      );
    } catch {
      /* ignore */
    }
  }

  // প্রিভিউ পেজ খোলা থাকলে ফর্মে লেখা বদলালেই সেটি সেখানে হালনাগাদ হয়
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (previewOpened.current) savePreviewDraft();
  }, [values]);

  function openPreview() {
    previewOpened.current = true;
    savePreviewDraft();
    window.open("/products/preview", "_blank", "noopener");
  }

  return (
    <form action={formAction} onSubmit={handleSubmit} noValidate className="seller-product-form relative space-y-5">
      <div className="flex justify-end">
        <Button type="button" variant="outline" size="sm" onClick={openPreview} className="gap-1.5">
          <Eye className="size-4" strokeWidth={1.8} />
          প্রিভিউ
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
      <div className="min-w-0 space-y-5">
      <FormSection title="প্রাথমিক তথ্য">
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="title" className="text-sm font-medium">
              প্রোডাক্টের নাম <span className="text-destructive">*</span>
            </label>
            <span className="text-xs tabular-nums text-muted-foreground">
              {values.title.length}/255
            </span>
          </div>
          <Input
            id="title"
            name="title"
            value={values.title}
            onChange={(e) => setValues((prev) => ({ ...prev, title: e.target.value }))}
            maxLength={255}
            placeholder={t("titlePlaceholder")}
            aria-invalid={invalid.title}
          />
          {errorFor("title", "titleRequired") && (
            <p className="text-xs text-destructive">{errorFor("title", "titleRequired")}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="categoryId" className="block text-sm font-medium">
            ক্যাটাগরি <span className="text-destructive">*</span>
          </label>
          <CategoryPicker
            id="categoryId"
            categories={categories}
            value={values.categoryId}
            onChange={requestCategoryChange}
            placeholder={t("category")}
            invalid={invalid.categoryId}
          />
          {/* ফর্ম অ্যাকশনের জন্য — পিকারের বাটন নিজে মান পাঠায় না */}
          <input type="hidden" name="categoryId" value={values.categoryId} />
          {errorFor("categoryId", "categoryRequired") && (
            <p className="text-xs text-destructive">{errorFor("categoryId", "categoryRequired")}</p>
          )}
          {recentCategories.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-muted-foreground">সম্প্রতি ব্যবহৃত:</span>
              {recentCategories.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => requestCategoryChange(c.id)}
                  className={cn(
                    "rounded-md px-2 py-0.5 text-xs transition-colors",
                    values.categoryId === c.id
                      ? "bg-primary/10 font-medium text-primary"
                      : "text-foreground hover:bg-muted"
                  )}
                >
                  {c.name}
                </button>
              ))}
            </div>
          )}
        </div>
        </div>

      <div id="product-images" className="scroll-mt-24 space-y-1.5">
        <label className="block text-sm font-medium">
          প্রোডাক্টের ছবি <span className="text-destructive">*</span>
        </label>
        <ProductImagesInput
          id="imageUrls"
          name="imageUrls"
          value={values.imageUrls}
          onValueChange={(v) => setValues((prev) => ({ ...prev, imageUrls: v }))}
          invalid={invalid.imageUrls}
          error={errorFor("imageUrls", "imageRequired")}
        />
      </div>
      </div>

      <div className="space-y-2 border-t pt-4">
        <p className="text-sm font-medium">
          প্রমোশন ছবি{" "}
          <span className="text-xs font-normal text-muted-foreground">(ঐচ্ছিক)</span>
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="promotionLongImageUrl" className="block text-xs font-medium text-muted-foreground">
              লম্বা ছবি
            </label>
            <ImageUrlInput
              id="promotionLongImageUrl"
              name="promotionLongImageUrl"
              value={values.promotionLongImageUrl}
              onValueChange={(v) => setValues((prev) => ({ ...prev, promotionLongImageUrl: v }))}
              single
              dropzone
              hideLabel
              invalid={!!state.errors?.promotionLongImageUrl}
            />
            {state.errors?.promotionLongImageUrl?.[0] && (
              <p className="text-xs text-destructive">{state.errors.promotionLongImageUrl[0]}</p>
            )}
          </div>
          <div className="space-y-1.5">
            <label htmlFor="promotionImageUrl" className="block text-xs font-medium text-muted-foreground">
              সাদা ব্যাকগ্রাউন্ডের ছবি
            </label>
            <ImageUrlInput
              id="promotionImageUrl"
              name="promotionImageUrl"
              value={values.promotionImageUrl}
              onValueChange={(v) => setValues((prev) => ({ ...prev, promotionImageUrl: v }))}
              single
              dropzone
              hideLabel
              invalid={!!state.errors?.promotionImageUrl}
            />
            {state.errors?.promotionImageUrl?.[0] && (
              <p className="text-xs text-destructive">{state.errors.promotionImageUrl[0]}</p>
            )}
          </div>
        </div>
      </div>

      <div className="space-y-3 border-t pt-4">
        <p className="text-sm font-medium">
          ভিডিও <span className="text-xs font-normal text-muted-foreground">(ঐচ্ছিক)</span>
        </p>
        <input type="hidden" name="videoUrl" value={values.videoUrl} />
        <div className="flex flex-wrap gap-2" role="group" aria-label="ভিডিওর ধরন">
          {([
            { value: "UPLOAD", label: "ভিডিও আপলোড" },
            { value: "YOUTUBE", label: "YouTube লিংক" },
            { value: "MEDIA", label: "Media Center" },
          ] as const).map((opt) => (
            <label
              key={opt.value}
              className={cn(
                "flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm transition-colors",
                videoSource === opt.value
                  ? "border-primary bg-primary-soft font-medium text-primary"
                  : "border-border bg-background text-foreground/80 hover:bg-muted"
              )}
            >
              <input
                type="radio"
                name="videoSource"
                value={opt.value}
                checked={videoSource === opt.value}
                onChange={() => {
                  setVideoSource(opt.value);
                  setVideoError(null);
                }}
                className="size-3.5 accent-primary"
              />
              {opt.label}
            </label>
          ))}
        </div>

        {videoSource === "UPLOAD" ? (
          <div className="rounded-xl border border-dashed bg-muted/30 p-3">
            <input
              ref={videoFileRef}
              type="file"
              accept="video/mp4"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleVideoUpload(f);
                e.target.value = "";
              }}
            />
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => videoFileRef.current?.click()}
                disabled={videoUploading}
                aria-label="ভিডিও বাছুন"
                className="flex size-11 shrink-0 items-center justify-center rounded-lg border bg-background text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground disabled:opacity-60"
              >
                {videoUploading ? (
                  <Loader2 className="size-5 animate-spin" />
                ) : (
                  <Upload className="size-5" strokeWidth={1.75} />
                )}
              </button>
              <div className="min-w-0 flex-1 text-xs text-muted-foreground">
                {videoUploading ? (
                  <p>ভিডিও আপলোড হচ্ছে... {videoProgress}%</p>
                ) : values.videoUrl ? (
                  <p className="break-all text-foreground">
                    ভিডিও যুক্ত হয়েছে: <span className="text-muted-foreground">{values.videoUrl}</span>
                  </p>
                ) : (
                  <p>MP4 ফাইল, সর্বোচ্চ 100MB ও 60 সেকেন্ড</p>
                )}
              </div>
              {values.videoUrl && !videoUploading && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 text-xs text-destructive hover:bg-destructive/10"
                  onClick={() => setValues((prev) => ({ ...prev, videoUrl: "" }))}
                >
                  সরান
                </Button>
              )}
            </div>
            {videoError && <p className="mt-2 text-xs text-destructive">{videoError}</p>}
          </div>
        ) : (
          <div className="space-y-1.5">
            <Input
              id="videoUrl"
              value={values.videoUrl}
              onChange={(e) => setValues((prev) => ({ ...prev, videoUrl: e.target.value }))}
              placeholder={
                videoSource === "YOUTUBE"
                  ? "https://www.youtube.com/watch?v=..."
                  : "https://..."
              }
              aria-label={videoSource === "YOUTUBE" ? "YouTube লিংক" : "Media Center লিংক"}
              aria-invalid={!!state.errors?.videoUrl}
            />
          </div>
        )}
        {state.errors?.videoUrl?.[0] && (
          <p className="text-xs text-destructive">{state.errors.videoUrl[0]}</p>
        )}
      </div>
      </FormSection>

      <div id="product-attributes" className="scroll-mt-24">
      {attrLoading && (
        <p className="text-sm text-muted-foreground">এই ক্যাটাগরির তথ্যগুলো লোড হচ্ছে...</p>
      )}
      {!attrLoading && attrDefs.length > 0 && (
        <ProductAttributeFields
          key={`${values.categoryId}-${attrResetKey}`}
          attributes={attrDefs}
          initial={attrInitial}
          errors={{ ...attrErrors, ...(state.errors ?? {}) }}
          onProgress={(filled, total) => setAttrProgress({ filled, total })}
          onClearError={(fieldKey) => {
            setAttrErrors((prev) => {
              if (!(fieldKey in prev)) return prev;
              const next = { ...prev };
              delete next[fieldKey];
              return next;
            });
            setClientErrors((prev) => {
              if (!(fieldKey in prev)) return prev;
              const next = { ...prev };
              delete next[fieldKey];
              return next;
            });
          }}
        />
      )}
      </div>

      <FormSection title="দাম, স্টক ও ভ্যারিয়েন্ট">
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-2">
          <label htmlFor="price" className="block text-sm font-medium">
            দাম <span className="text-destructive">*</span>
          </label>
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
          <label htmlFor="compareAtPrice" className="block text-sm font-medium">
            আগের দাম <span className="text-destructive">*</span>
          </label>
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
          <label htmlFor="stock" className="block text-sm font-medium">
            স্টক <span className="text-destructive">*</span>
          </label>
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

      <div className="space-y-2">
        <label htmlFor="sku" className="block text-sm font-medium">
          সেলার SKU <span className="text-xs font-normal text-muted-foreground">(ঐচ্ছিক)</span>
        </label>
        <Input
          id="sku"
          name="sku"
          value={values.sku ?? ""}
          onChange={(e) => setValues((prev) => ({ ...prev, sku: e.target.value }))}
          placeholder="SKU (ঐচ্ছিক — না দিলে অটো তৈরি হবে)"
        />
      </div>

      {categoryDialogOpen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/50"
            onClick={() => {
              setCategoryDialogOpen(false);
              setPendingCategoryId(null);
            }}
            aria-hidden
          />
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="category-change-title"
            className="relative w-full max-w-sm rounded-xl border bg-card p-5 shadow-xl"
          >
            <h2 id="category-change-title" className="text-base font-semibold">
              ক্যাটাগরি পরিবর্তন করবেন?
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              ক্যাটাগরি পরিবর্তন করলে আগের ক্যাটাগরির অ্যাট্রিবিউটে দেওয়া সব তথ্য মুছে যাবে এবং নতুন ক্যাটাগরির তথ্য আসবে। আপনি নিশ্চিত?
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setCategoryDialogOpen(false);
                  setPendingCategoryId(null);
                }}
              >
                বাতিল
              </Button>
              <Button type="button" onClick={confirmCategoryChange}>
                হ্যাঁ, পরিবর্তন করুন
              </Button>
            </div>
          </div>
        </div>
      )}

      <div className="space-y-2">
        <p className="text-sm font-medium">ভ্যারিয়েন্ট (কালার ও সাইজ)</p>
        <p className="text-xs text-muted-foreground">
          একাধিক অপশন থাকলে (যেমন কালার বা সাইজ) বাছাই করুন — না থাকলে খালি রাখুন
        </p>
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
      </FormSection>

      <FormSection title="পণ্যের বিবরণ">
      {/* Main Description */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-medium">Main Description</p>
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" size="sm" className="h-7 gap-1.5 border-orange-400 text-orange-600 hover:bg-orange-50" onClick={() => setAdvancedOpen(true)}>
              <Maximize2 className="size-3.5" />
              উন্নত মোড
            </Button>
            <Button type="button" variant="outline" size="sm" className="h-7 gap-1.5">
              <Eye className="size-3.5" />
              প্রদর্শন
            </Button>
          </div>
        </div>
        <input type="hidden" name="description" value={values.description} />
        <RichTextEditor
          value={values.description}
          onChange={(html) => setValues((prev) => ({ ...prev, description: html }))}
          placeholder="Please input"
        />
        {errorFor("description", "descriptionRequired") && (
          <p className="text-xs text-destructive">{errorFor("description", "descriptionRequired")}</p>
        )}
      </div>

      {/* Product Description (secondary) */}
      <div className="space-y-2">
        <p className="text-sm font-medium">Product Description</p>
        <div className="overflow-hidden rounded-lg border bg-background">
          <div className="flex flex-wrap items-center gap-1 border-b bg-muted/40 px-2 py-1.5">
            <button type="button" className="rounded px-1.5 py-1 text-xs font-semibold text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Heading">H ▾</button>
            <button type="button" className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Bold"><Bold className="size-4" /></button>
            <button type="button" className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Italic"><Italic className="size-4" /></button>
            <button type="button" className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Underline"><Underline className="size-4" /></button>
            <button type="button" className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Bullet list"><List className="size-4" /></button>
            <button type="button" className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Numbered list"><ListOrdered className="size-4" /></button>
            <button type="button" className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Align"><AlignLeft className="size-4" /></button>
            <button type="button" className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Image"><ImageIcon className="size-4" /></button>
            <Maximize2 className="ml-auto size-4 text-muted-foreground" />
          </div>
          <Textarea
            rows={4}
            placeholder="Please input"
            className="border-0 focus-visible:ring-0"
          />
        </div>
      </div>

      {/* Highlights */}
      <div className="space-y-2">
        <label htmlFor="highlights" className="block text-sm font-medium">
          <span className="text-destructive">* </span>পণ্যের হাইলাইট
        </label>
        <div className="overflow-hidden rounded-lg border bg-background">
          <div className="flex flex-wrap items-center gap-1 border-b bg-muted/40 px-2 py-1.5">
            <button type="button" className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Bullet list"><List className="size-4" /></button>
            <button type="button" className="rounded px-1.5 py-1 text-xs text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Dropdown">▾</button>
          </div>
          <Textarea
            id="highlights"
            name="highlights"
            rows={3}
            value={values.highlights}
            onChange={(e) => setValues((prev) => ({ ...prev, highlights: e.target.value }))}
            placeholder="Please input"
            aria-invalid={!!state.errors?.highlights}
            className="border-0 focus-visible:ring-0"
          />
        </div>
        {state.errors?.highlights?.[0] && (
          <p className="text-xs text-destructive">{state.errors.highlights[0]}</p>
        )}
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">ভাষা:</span>
          <select className="h-8 rounded-md border bg-background px-2 text-xs">
            <option>English</option>
            <option>বাংলা</option>
          </select>
        </div>
      </div>
      </FormSection>

      <FormSection title="শিপিং ও ওয়ারেন্টি">
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-2">
          <label htmlFor="packageLength" className="block text-sm font-medium">
            প্যাকেজের দৈর্ঘ্য (সেমি)
          </label>
          <Input
            id="packageLength"
            name="packageLength"
            type="number"
            min="0"
            step="0.01"
            value={values.packageLength}
            onChange={(e) => setValues((prev) => ({ ...prev, packageLength: e.target.value }))}
            placeholder="Length"
            aria-invalid={!!state.errors?.packageLength}
          />
          {state.errors?.packageLength?.[0] && (
            <p className="text-xs text-destructive">{state.errors.packageLength[0]}</p>
          )}
        </div>
        <div className="space-y-2">
          <label htmlFor="packageWidth" className="block text-sm font-medium">
            প্যাকেজের প্রস্থ (সেমি)
          </label>
          <Input
            id="packageWidth"
            name="packageWidth"
            type="number"
            min="0"
            step="0.01"
            value={values.packageWidth}
            onChange={(e) => setValues((prev) => ({ ...prev, packageWidth: e.target.value }))}
            placeholder="Width"
            aria-invalid={!!state.errors?.packageWidth}
          />
          {state.errors?.packageWidth?.[0] && (
            <p className="text-xs text-destructive">{state.errors.packageWidth[0]}</p>
          )}
        </div>
        <div className="space-y-2">
          <label htmlFor="packageHeight" className="block text-sm font-medium">
            প্যাকেজের উচ্চতা (সেমি)
          </label>
          <Input
            id="packageHeight"
            name="packageHeight"
            type="number"
            min="0"
            step="0.01"
            value={values.packageHeight}
            onChange={(e) => setValues((prev) => ({ ...prev, packageHeight: e.target.value }))}
            placeholder="Height"
            aria-invalid={!!state.errors?.packageHeight}
          />
          {state.errors?.packageHeight?.[0] && (
            <p className="text-xs text-destructive">{state.errors.packageHeight[0]}</p>
          )}
        </div>
      </div>

      <div className="space-y-2">
        <p className="text-sm font-medium">ডেঞ্জারাস গুডস</p>
        <div className="flex flex-wrap gap-4" role="group" aria-label="ডেঞ্জারাস গুডস">
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="radio"
              name="dangerousGoods"
              value="false"
              checked={!dangerousGoods}
              onChange={() => setDangerousGoods(false)}
              className="size-4 accent-primary"
            />
            কোনোটিই নয়
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="radio"
              name="dangerousGoods"
              value="true"
              checked={dangerousGoods}
              onChange={() => setDangerousGoods(true)}
              className="size-4 accent-primary"
            />
            ব্যাটারি / দাহ্য / তরল পদার্থ আছে
          </label>
        </div>
      </div>

      <div className="space-y-2">
        <label htmlFor="warrantyType" className="block text-sm font-medium">
          ওয়ারেন্টির ধরন
        </label>
        <select
          id="warrantyType"
          name="warrantyType"
          value={values.warrantyType}
          onChange={(e) =>
            setValues((prev) => ({
              ...prev,
              warrantyType: e.target.value,
              warrantyDuration: e.target.value === "NONE" || !e.target.value ? "" : prev.warrantyDuration,
            }))
          }
          className="h-10 w-full rounded-md border border-input bg-card px-3 text-sm"
        >
          <option value="">— নির্বাচন করুন —</option>
          <option value="NONE">ওয়ারেন্টি নেই</option>
          <option value="BRAND">ব্র্যান্ড ওয়ারেন্টি</option>
          <option value="SELLER">সেলার ওয়ারেন্টি</option>
        </select>
      </div>

      {values.warrantyType && values.warrantyType !== "NONE" && (
        <div className="space-y-2">
          <label htmlFor="warrantyDuration" className="block text-sm font-medium">
            ওয়ারেন্টির সময়
          </label>
          <select
            id="warrantyDuration"
            name="warrantyDuration"
            value={values.warrantyDuration}
            onChange={(e) => setValues((prev) => ({ ...prev, warrantyDuration: e.target.value }))}
            className="h-10 w-full rounded-md border border-input bg-card px-3 text-sm"
          >
            <option value="">— নির্বাচন করুন —</option>
            {WARRANTY_DURATIONS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <label htmlFor="warrantyPolicy" className="block text-sm font-medium">
            ওয়ারেন্টি নীতি <span className="text-xs font-normal text-muted-foreground">(ঐচ্ছিক)</span>
          </label>
          <Textarea
            id="warrantyPolicy"
            name="warrantyPolicy"
            rows={2}
            value={values.warrantyPolicy}
            onChange={(e) => setValues((prev) => ({ ...prev, warrantyPolicy: e.target.value }))}
            aria-invalid={!!state.errors?.warrantyPolicy}
          />
        </div>
        <div className="space-y-2">
          <label htmlFor="returnPolicy" className="block text-sm font-medium">
            রিটার্ন নীতি <span className="text-xs font-normal text-muted-foreground">(ঐচ্ছিক)</span>
          </label>
          <Textarea
            id="returnPolicy"
            name="returnPolicy"
            rows={2}
            value={values.returnPolicy}
            onChange={(e) => setValues((prev) => ({ ...prev, returnPolicy: e.target.value }))}
            aria-invalid={!!state.errors?.returnPolicy}
          />
        </div>
      </div>
      </FormSection>

      <div className="flex items-center gap-3 pt-1">
        <Button type="submit" disabled={pending}>
          {pending ? t("submitting") : productId ? t("update") : t("create")}
        </Button>
        <Button asChild variant="outline">
          <Link href="/seller/products">{t("cancel")}</Link>
        </Button>
      </div>

      {state.message && !state.errors && (
        <p className="rounded-lg bg-success-soft p-3 text-sm text-success-hover">{state.message}</p>
      )}
      </div>

      <ContentScore
        input={{
          title: values.title,
          categoryId: values.categoryId,
          imageCount: imageOptions.length,
          attrFilled: attrProgress.filled,
          attrTotal: attrProgress.total,
          price: values.price,
          compareAtPrice: values.compareAtPrice,
          stock: values.stock,
          sku: values.sku,
          description: values.description,
          highlights: values.highlights,
          weight: weightKg,
          packageLength: values.packageLength,
          packageWidth: values.packageWidth,
          packageHeight: values.packageHeight,
          warrantyType: values.warrantyType,
        }}
      />
      </div>
      {advancedOpen && (
        <div className="fixed inset-0 z-[90] flex flex-col bg-background">
          {/* Header */}
          <div className="flex items-center justify-between border-b px-4 py-3">
            <h2 className="text-base font-semibold text-foreground md:text-lg">
              পণ্যের বিবরণ: উন্নত মোড
            </h2>
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setAdvancedOpen(false)}>
                বাতিল করুন
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => { setAdvancedOpen(false); openPreview(); }}>
                প্রদর্শন
              </Button>
              <Button type="button" size="sm" className="bg-orange-500 text-white hover:bg-orange-600" onClick={() => setAdvancedOpen(false)}>
                বিবরণ সংরক্ষণ করুন
              </Button>
            </div>
          </div>

          {/* Toolbar */}
          <div className="flex flex-wrap items-center gap-1 border-b bg-muted/30 px-3 py-2">
            <button type="button" className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Undo"><Undo2 className="size-4" /></button>
            <button type="button" className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Redo"><Redo2 className="size-4" /></button>
            <span className="mx-1 h-5 w-px bg-border" />
            <button type="button" className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Paint"><Palette className="size-4" /></button>
            <button type="button" className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Eraser"><Eraser className="size-4" /></button>
            <span className="mx-1 h-5 w-px bg-border" />
            <button type="button" className="rounded px-2 py-1 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground">11 ▾</button>
            <span className="mx-1 h-5 w-px bg-border" />
            <button type="button" className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Bold"><Bold className="size-4" /></button>
            <button type="button" className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Italic"><Italic className="size-4" /></button>
            <button type="button" className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Underline"><Underline className="size-4" /></button>
            <button type="button" className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Color"><span className="text-xs font-bold text-foreground">A</span><span className="block h-0.5 w-3 bg-primary" /></button>
            <span className="mx-1 h-5 w-px bg-border" />
            <button type="button" className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Align left"><AlignLeft className="size-4" /></button>
            <button type="button" className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Align center"><AlignCenter className="size-4" /></button>
            <button type="button" className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Align right"><AlignRight className="size-4" /></button>
            <button type="button" className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Justify"><AlignJustify className="size-4" /></button>
            <span className="mx-1 h-5 w-px bg-border" />
            <button type="button" className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Bullet list"><List className="size-4" /></button>
            <button type="button" className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Numbered list"><ListOrdered className="size-4" /></button>
            <span className="mx-1 h-5 w-px bg-border" />
            <button type="button" className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Table"><Table2 className="size-4" /></button>
            <button type="button" className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Image"><ImageIcon className="size-4" /></button>
            <button type="button" className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Code"><Code2 className="size-4" /></button>
          </div>

          {/* Body */}
          <div className="flex min-h-0 flex-1">
            {/* Sidebar */}
            <aside className="w-64 shrink-0 overflow-y-auto border-r bg-muted/20 p-3">
              <div className="mb-3 flex border-b">
                <button type="button" className="flex-1 border-b-2 border-orange-500 px-2 py-1.5 text-sm font-semibold text-orange-600">উপাদান</button>
                <button type="button" className="flex-1 px-2 py-1.5 text-sm font-medium text-muted-foreground">টেমপ্লেট</button>
              </div>

              <div className="space-y-4">
                <div>
                  <div className="mb-2 flex items-center justify-between text-sm font-semibold">
                    <span>ছবি ⓘ</span>
                    <span className="text-muted-foreground">^</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div className="flex h-16 items-center justify-center rounded border bg-background"><ImageIcon className="size-5 text-muted-foreground" /></div>
                    <div className="flex h-16 items-center justify-center gap-1 rounded border bg-background"><ImageIcon className="size-4 text-muted-foreground" /><ImageIcon className="size-4 text-muted-foreground" /></div>
                    <div className="flex h-16 items-center justify-center gap-1 rounded border bg-background"><ImageIcon className="size-3 text-muted-foreground" /><ImageIcon className="size-3 text-muted-foreground" /><ImageIcon className="size-3 text-muted-foreground" /></div>
                  </div>
                </div>

                <div>
                  <div className="mb-2 flex items-center justify-between text-sm font-semibold">
                    <span>টেক্সট এবং চিত্র ⓘ</span>
                    <span className="text-muted-foreground">^</span>
                  </div>
                  <div className="space-y-2">
                    <div className="flex h-14 items-center gap-2 rounded border bg-background p-2">
                      <div className="size-8 rounded bg-muted" />
                      <div className="flex-1 space-y-1"><span className="block h-1.5 w-full rounded bg-muted" /><span className="block h-1.5 w-4/5 rounded bg-muted" /><span className="block h-1.5 w-3/5 rounded bg-muted" /></div>
                    </div>
                    <div className="flex h-14 items-center gap-2 rounded border bg-background p-2">
                      <div className="flex-1 space-y-1"><span className="block h-1.5 w-full rounded bg-muted" /><span className="block h-1.5 w-4/5 rounded bg-muted" /><span className="block h-1.5 w-3/5 rounded bg-muted" /></div>
                      <div className="size-8 rounded bg-muted" />
                    </div>
                  </div>
                </div>

                <div>
                  <div className="mb-2 flex items-center justify-between text-sm font-semibold">
                    <span>ফ্রি ডিজাইন ⓘ</span>
                    <span className="text-muted-foreground">^</span>
                  </div>
                  <div className="flex h-14 items-center gap-2 rounded border bg-background p-2">
                    <div className="size-8 rounded bg-muted" />
                    <div className="flex-1 space-y-1"><span className="block h-1.5 w-full rounded bg-muted" /><span className="block h-1.5 w-4/5 rounded bg-muted" /><span className="block h-1.5 w-3/5 rounded bg-muted" /></div>
                  </div>
                </div>
              </div>
            </aside>

            {/* Main editor */}
            <main className="min-w-0 flex-1 overflow-y-auto p-4">
              <div className="mx-auto max-w-3xl">
                <textarea
                  value={values.description}
                  onChange={(e) => setValues((prev) => ({ ...prev, description: e.target.value }))}
                  placeholder="Please input"
                  className="min-h-[420px] w-full resize-y rounded-lg border bg-background p-4 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>
            </main>
          </div>
        </div>
      )}
    </form>
  );
}
