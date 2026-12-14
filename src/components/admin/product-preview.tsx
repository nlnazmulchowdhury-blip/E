"use client";

import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import {
  Heart,
  ImageIcon,
  Loader2,
  Monitor,
  Pencil,
  Phone,
  Plus,
  ShoppingCart,
  Smartphone,
  Tablet,
  X,
  Zap,
} from "lucide-react";
import { formatBDT } from "@/lib/format";
import { cn } from "@/lib/utils";

export type ProductPreviewValues = {
  title: string;
  categoryName: string;
  price: string;
  compareAtPrice: string;
  stock: string;
  imageUrls: string[];
  description: string;
  isFlashSale: boolean;
  flashSalePrice: string;
};

export type PreviewDevice = "desktop" | "tablet" | "mobile";

/** ডেস্কটপ / ট্যাব / ফোন — প্রিভিউ কোন স্ক্রিনের মতো দেখাবে */
export function PreviewDeviceToggle({
  value,
  onChange,
  iconOnly = false,
}: {
  value: PreviewDevice;
  onChange: (device: PreviewDevice) => void;
  /** সরু জায়গায় (ফোনের উপরের বারে) শুধু আইকন দেখাবে */
  iconOnly?: boolean;
}) {
  const tDev = useTranslations("ProductPreview");
  const options = [
    { key: "desktop", label: "desktop", Icon: Monitor },
    { key: "tablet", label: "tablet", Icon: Tablet },
    { key: "mobile", label: "phone", Icon: Smartphone },
  ] as const;

  return (
    <div className="flex shrink-0 items-center gap-1 rounded-lg border bg-card p-1">
      {options.map(({ key, label, Icon }) => (
        <button
          key={key}
          type="button"
          onClick={() => onChange(key)}
          aria-pressed={value === key}
          aria-label={tDev(label)}
          title={tDev(label)}
          className={cn(
            "flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
            value === key
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          )}
        >
          <Icon className="size-3.5" />
          {!iconOnly && tDev(label)}
        </button>
      ))}
    </div>
  );
}

export type PreviewEdit = {
  title?: string;
  price?: string;
  description?: string;
  imageUrls?: string[];
};

/** সাইটের প্রোডাক্ট পেজ যেভাবে দেখাবে তার লাইভ প্রিভিউ — এখানেই ছবি/নাম/দাম/বিবরণ লেখা যায় */
export function ProductPreview({
  values,
  onChange,
  device = "desktop",
}: {
  values: ProductPreviewValues;
  onChange: (patch: PreviewEdit) => void;
  device?: PreviewDevice;
}) {
  const t = useTranslations("ProductPreview");
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const price = Number(values.price) || 0;
  const compareAt = Number(values.compareAtPrice) || 0;
  const flashPrice = values.isFlashSale ? Number(values.flashSalePrice) || 0 : 0;
  const displayPrice = flashPrice > 0 ? flashPrice : price;
  const discount =
    compareAt > displayPrice
      ? Math.round(((compareAt - displayPrice) / compareAt) * 100)
      : null;
  const outOfStock = values.stock.trim() !== "" && (Number(values.stock) || 0) === 0;
  const images = values.imageUrls;

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setUploading(true);
    setUploadError(null);
    try {
      const urls: string[] = [];
      for (const file of Array.from(files)) {
        const fd = new FormData();
        fd.append("file", file);
        const res = await fetch("/api/upload", { method: "POST", body: fd });
        const data = (await res.json()) as { url?: string; error?: string };
        if (!res.ok || !data.url) throw new Error(data.error ?? t("uploadFailed"));
        urls.push(data.url);
      }
      onChange({ imageUrls: [...values.imageUrls, ...urls] });
    } catch (e) {
      setUploadError(e instanceof Error ? e.message : t("uploadFailed"));
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-3.5">
      <input
        ref={fileRef}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp,image/gif"
        className="hidden"
        onChange={(e) => {
          handleFiles(e.target.files);
          e.target.value = "";
        }}
      />

      <div
        className={cn(
          "grid gap-4",
          device === "mobile" ? "grid-cols-1" : "sm:grid-cols-2"
        )}
      >
        {/* ছবি */}
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
            aria-label={t("uploadImage")}
            className="group relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-xl border bg-muted"
          >
            {images[0] ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={images[0]} alt="" className="size-full object-cover" />
            ) : (
              <span className="flex flex-col items-center justify-center gap-1.5 text-muted-foreground/60">
                <ImageIcon className="size-8" />
                <span className="text-[11px] font-medium">{t("addImage")}</span>
              </span>
            )}
            {images[0] && (
              <span className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 bg-black/55 py-1.5 text-[11px] font-medium text-white opacity-0 transition-opacity group-hover:opacity-100">
                <Pencil className="size-3" />
                {t("changeImage")}
              </span>
            )}
            {uploading && (
              <span className="absolute inset-0 flex items-center justify-center bg-background/70">
                <Loader2 className="size-5 animate-spin text-primary" />
              </span>
            )}
          </button>

          <div className="flex flex-wrap gap-1.5">
            {images.map((url, i) => (
              <div
                key={`${url}-${i}`}
                className={cn(
                  "relative size-12 overflow-hidden rounded-lg border bg-muted",
                  i === 0 && "ring-2 ring-brand"
                )}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={url} alt="" className="size-full object-cover" />
                <button
                  type="button"
                  aria-label={t("removeImage")}
                  onClick={() =>
                    onChange({ imageUrls: images.filter((_, index) => index !== i) })
                  }
                  className="absolute top-0 right-0 flex size-4 items-center justify-center rounded-bl bg-black/60 text-white"
                >
                  <X className="size-3" />
                </button>
              </div>
            ))}
            <button
              type="button"
              aria-label={t("addMoreImages")}
              onClick={() => fileRef.current?.click()}
              className="flex size-12 items-center justify-center rounded-lg border border-dashed text-muted-foreground hover:border-primary hover:text-primary"
            >
              <Plus className="size-4" />
            </button>
          </div>

          {uploadError && <p className="text-xs text-destructive">{uploadError}</p>}
        </div>

        {/* তথ্য */}
        <div className="space-y-2.5">
          <input
            value={values.title}
            onChange={(e) => onChange({ title: e.target.value })}
            placeholder={t("titlePlaceholder")}
            aria-label={t("titlePlaceholder")}
            className="w-full rounded-md border-b border-dashed border-transparent bg-transparent pb-0.5 text-base leading-6 font-bold outline-none transition-colors hover:border-muted-foreground/40 focus:border-primary"
          />

          <div className="flex flex-wrap items-end justify-between gap-x-3 gap-y-1">
            <div className="flex items-end gap-2">
              <div className="flex items-baseline gap-0.5">
                <span className="text-2xl font-bold text-primary">৳</span>
                <input
                  value={values.price}
                  onChange={(e) => onChange({ price: e.target.value })}
                  inputMode="decimal"
                  placeholder="0"
                  aria-label={t("priceLabel")}
                  className="w-24 rounded-md border-b border-dashed border-transparent bg-transparent text-2xl font-bold text-primary outline-none transition-colors placeholder:text-primary/40 hover:border-primary/40 focus:border-primary"
                />
              </div>
              {compareAt > displayPrice && (
                <>
                  <span className="text-sm text-muted-foreground line-through">
                    {formatBDT(compareAt)}
                  </span>
                  {discount !== null && discount > 0 && (
                    <span className="text-sm font-semibold text-primary">
                      -{discount}%
                    </span>
                  )}
                </>
              )}
            </div>
            <p
              className={cn(
                "pb-1 text-xs font-semibold",
                outOfStock ? "text-red-600" : "text-green-600"
              )}
            >
              {outOfStock ? t("outOfStock") : t("inStock")}
            </p>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-muted-foreground">{t("quantity")}</span>
              <div className="flex h-9 items-stretch overflow-hidden rounded-lg border text-sm">
                <span className="flex w-8 items-center justify-center border-r text-muted-foreground">
                  −
                </span>
                <span className="flex w-10 items-center justify-center font-medium">1</span>
                <span className="flex w-8 items-center justify-center border-l text-muted-foreground">
                  +
                </span>
              </div>
            </div>
            <span className="flex size-9 items-center justify-center rounded-lg border">
              <Heart className="size-4 text-muted-foreground" />
            </span>
          </div>

          <div className="flex gap-2">
            <span className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg border border-primary bg-white text-sm font-semibold text-primary">
              <ShoppingCart className="size-4" />
              {t("addToCart")}
            </span>
            <span className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg bg-brand text-sm font-semibold text-[#111827]">
              <Zap className="size-4" />
              {t("buyNow")}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <span className="flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[#25D366] text-xs font-semibold text-white">
              Order On WhatsApp
            </span>
            <span className="flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[#1E3A8A] text-xs font-semibold text-white">
              <Phone className="size-4" />
              Call For Order
            </span>
          </div>

          <div>
            <h4 className="mb-1 text-sm font-semibold">{t("descriptionTitle")}</h4>
            <textarea
              value={values.description}
              onChange={(e) => onChange({ description: e.target.value })}
              rows={3}
              placeholder={t("descriptionPlaceholder")}
              aria-label={t("descriptionLabel")}
              className="w-full resize-y rounded-md border-b border-dashed border-transparent bg-transparent text-xs leading-relaxed text-muted-foreground outline-none transition-colors hover:border-muted-foreground/40 focus:border-primary"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
