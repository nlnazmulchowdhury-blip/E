"use client";

import { useActionState, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { createBanner, updateBanner, type AdminState } from "@/lib/actions/admin";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { ImageUrlInput, uploadImageFile } from "@/components/shared/image-url-input";
import {
  BannerPreview,
  type BannerPreviewItem,
  type CollageImage,
} from "@/components/admin/banner-preview";
import {
  PreviewDeviceToggle,
  type PreviewDevice,
} from "@/components/admin/product-preview";
import { cn } from "@/lib/utils";
import { Eye, EyeOff, Plus } from "lucide-react";

const POSITION_LABELS: Record<string, string> = {
  HERO: "হিরো স্লাইডার",
  STRIP: "স্ট্রিপ (হিরোর নিচে)",
  PROMO: "প্রোমো কার্ড",
};

const PREVIEW_HIDDEN_KEY = "admin:bannerPreviewHidden";

export type BannerFormDefaults = {
  title: string;
  subtitle: string;
  imageUrl: string;
  linkUrl: string;
  position: string;
  sortOrder: string;
  isActive: boolean;
};

export type BannerProductOption = { id: string; title: string; slug: string };

export function BannerForm({
  bannerId,
  defaults,
  products = [],
  others = [],
  collageImages = [],
  heading,
}: {
  bannerId?: string;
  defaults?: BannerFormDefaults;
  products?: BannerProductOption[];
  /** সাইটে থাকা বাকি ব্যানার — প্রিভিউতে একসাথে দেখানোর জন্য */
  others?: BannerPreviewItem[];
  /** হোমপেজের হিরো কোলাজের ছবি — প্রিভিউয়ের ডিফল্ট স্লাইডে দেখানোর জন্য */
  collageImages?: CollageImage[];
  /** পেজের টাইটেল রো — ডানপাশে ভিউ টগল বসে */
  heading?: ReactNode;
}) {
  const action = bannerId ? updateBanner.bind(null, bannerId) : createBanner;
  const [state, formAction, pending] = useActionState<AdminState, FormData>(action, {});
  const isEdit = !!bannerId;

  // ফর্ম ও লাইভ প্রিভিউ একই স্টেট থেকে চলে
  const [values, setValues] = useState({
    title: defaults?.title ?? "",
    subtitle: defaults?.subtitle ?? "",
    imageUrl: defaults?.imageUrl ?? "",
    linkUrl: defaults?.linkUrl ?? "",
    position: defaults?.position ?? "HERO",
    sortOrder: defaults?.sortOrder ?? "0",
    isActive: defaults?.isActive ?? true,
  });

  const [device, setDevice] = useState<PreviewDevice>("desktop");

  // "আরেকটা ব্যানার এড করুন" → পিসি থেকে ছবি বেছে নিলেই প্রিভিউতে নতুন ব্যানার যোগ হয়
  const [extras, setExtras] = useState<{ key: number; imageUrl: string }[]>([]);
  const [uploadingExtraKey, setUploadingExtraKey] = useState<number | null>(null);
  const [extraUploadError, setExtraUploadError] = useState<string | null>(null);
  const extraFileRef = useRef<HTMLInputElement>(null);
  const pendingExtraKey = useRef<number | null>(null);

  const openExtraPicker = (key: number) => {
    pendingExtraKey.current = key;
    extraFileRef.current?.click();
  };

  const addExtra = () => {
    const key = Date.now();
    setExtras((prev) => [...prev, { key, imageUrl: "" }]);
    // একই ক্লিকেই ফাইল ডায়ালগ খোলে — ব্রাউজার এখানে ব্লক করে না
    openExtraPicker(key);
  };

  const removeExtra = (key: number) => setExtras((prev) => prev.filter((extra) => extra.key !== key));

  const uploadExtraImage = async (key: number, file: File) => {
    setUploadingExtraKey(key);
    setExtraUploadError(null);
    try {
      const url = await uploadImageFile(file);
      setExtras((prev) =>
        prev.map((extra) => (extra.key === key ? { ...extra, imageUrl: url } : extra))
      );
    } catch (e) {
      setExtraUploadError(e instanceof Error ? e.message : "আপলোড ব্যর্থ হয়েছে");
    } finally {
      setUploadingExtraKey(null);
    }
  };

  // সার্ভারে localStorage থাকে না, তাই প্রথম রেন্ডারে সবসময় true —
  // নাহলে server HTML ও client HTML মিলে না গিয়ে hydration error দেয়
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

  // নতুন ব্যানার পেজে পেজ-টাইটেল রো-তে কন্ট্রোলগুলো নিয়ে যাওয়া হয় (পোর্টাল)
  const [controlsHost, setControlsHost] = useState<HTMLElement | null>(null);
  useEffect(() => {
    setControlsHost(document.getElementById("banner-preview-controls"));
  }, []);

  // লিংকের বদলে লিস্ট থেকে প্রোডাক্ট বেছে নিলে সরাসরি তার পেজে যাবে
  const selectedProductId =
    products.find((p) => `/products/${p.slug}` === values.linkUrl)?.id ?? "";

  const previewControls = (
    <div className="flex items-center gap-2">
      {showPreview && <PreviewDeviceToggle value={device} onChange={setDevice} />}
      <button
        type="button"
        onClick={() => setShowPreview((v) => !v)}
        aria-pressed={!showPreview}
        aria-label={showPreview ? "প্রিভিউ লুকান" : "প্রিভিউ দেখান"}
        title={showPreview ? "প্রিভিউ লুকান" : "প্রিভিউ দেখান"}
        className={cn(
          "flex size-9 items-center justify-center rounded-lg border bg-card transition-colors",
          showPreview
            ? "text-muted-foreground hover:bg-muted hover:text-foreground"
            : "border-primary/40 bg-primary/10 text-primary"
        )}
      >
        {showPreview ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  );

  return (
    <>
      {controlsHost && createPortal(previewControls, controlsHost)}
    <form action={formAction} className="space-y-4">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        {heading}
        {!controlsHost && previewControls}
      </div>

      <div className="rounded-lg border bg-muted/40 p-3 text-xs text-muted-foreground">
        <p className="mb-1 font-medium text-foreground">ব্যানারের সাইজ (পিক্সেল)</p>
        <ul className="grid grid-cols-2 gap-x-4 gap-y-0.5 sm:grid-cols-4">
          <li>ডেস্কটপ: 1920 × 650</li>
          <li>ল্যাপটপ: 1440 × 500</li>
          <li>মোবাইল: 750 × 900</li>
          <li>ট্যাবলেট: 1200 × 600</li>
        </ul>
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
          <BannerPreview
            device={device}
            values={values}
            others={others}
            collageImages={collageImages}
            extras={extras.map((extra) => ({
              title: "",
              subtitle: "",
              imageUrl: extra.imageUrl,
              linkUrl: "",
              position: values.position,
              isActive: true,
            }))}
            onRemoveExtra={(index) => {
              const extra = extras[index];
              if (extra) removeExtra(extra.key);
            }}
            onPickExtraImage={(index) => {
              const extra = extras[index];
              if (extra) openExtraPicker(extra.key);
            }}
            uploadingExtraIndex={
              uploadingExtraKey === null ? null : extras.findIndex((e) => e.key === uploadingExtraKey)
            }
          />
          {values.linkUrl.trim() && (
            <p className="mt-2 truncate text-center text-[11px] text-muted-foreground">
              ক্লিকে যাবে: <span className="font-medium">{values.linkUrl.trim()}</span>
            </p>
          )}
        </div>
        {/* সাইটে আরেকটা ব্যানার যোগ করলে কেমন লাগবে — নিচে বাম কোণে */}
        <div className="mt-3 flex items-center gap-3">
          <button
            type="button"
            onClick={addExtra}
            aria-label="আরেকটা ব্যানার এড করুন"
            title="আরেকটা ব্যানার এড করুন"
            className="flex size-9 items-center justify-center rounded-lg border border-dashed border-primary/40 text-primary transition-colors hover:bg-primary/5"
          >
            <Plus className="size-4" />
          </button>
          {extraUploadError && (
            <span className="text-xs text-destructive">{extraUploadError}</span>
          )}
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Input
            id="title"
            name="title"
            placeholder="টাইটেল (ঐচ্ছিক)"
            value={values.title}
            onChange={(e) => setValues((prev) => ({ ...prev, title: e.target.value }))}
          />
          {state.errors?.title && (
            <p className="mt-1 text-xs text-destructive">{state.errors.title[0]}</p>
          )}
        </div>
        <div>
          <Input
            id="subtitle"
            name="subtitle"
            placeholder="সাবটাইটেল (ঐচ্ছিক)"
            value={values.subtitle}
            onChange={(e) => setValues((prev) => ({ ...prev, subtitle: e.target.value }))}
          />
          {state.errors?.subtitle && (
            <p className="mt-1 text-xs text-destructive">{state.errors.subtitle[0]}</p>
          )}
        </div>
      </div>

      <ImageUrlInput
        id="imageUrl"
        name="imageUrl"
        single
        hideLabel
        placeholder="ছবির লিংক"
        value={values.imageUrl}
        onValueChange={(v) => setValues((prev) => ({ ...prev, imageUrl: v }))}
        error={state.errors?.imageUrl?.[0]}
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <Input
            id="linkUrl"
            name="linkUrl"
            placeholder="লিংক (ঐচ্ছিক)"
            value={values.linkUrl}
            onChange={(e) => setValues((prev) => ({ ...prev, linkUrl: e.target.value }))}
          />
          {state.errors?.linkUrl && (
            <p className="mt-1 text-xs text-destructive">{state.errors.linkUrl[0]}</p>
          )}
        </div>
        <div>
          <select
            id="productPick"
            className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
            value={selectedProductId}
            onChange={(e) => {
              const picked = products.find((p) => p.id === e.target.value);
              setValues((prev) => ({
                ...prev,
                linkUrl: picked ? `/products/${picked.slug}` : "",
              }));
            }}
          >
            <option value="">প্রোডাক্ট লিংক (ঐচ্ছিক)</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
        </div>
        <div>
          <select
            id="position"
            name="position"
            className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
            value={values.position}
            onChange={(e) => setValues((prev) => ({ ...prev, position: e.target.value }))}
          >
            {Object.entries(POSITION_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          {state.errors?.position && (
            <p className="mt-1 text-xs text-destructive">{state.errors.position[0]}</p>
          )}
        </div>
        <div>
          <Input
            id="sortOrder"
            name="sortOrder"
            type="number"
            min="0"
            step="1"
            placeholder="ক্রম (ছোট আগে)"
            value={values.sortOrder}
            onChange={(e) => setValues((prev) => ({ ...prev, sortOrder: e.target.value }))}
          />
          {state.errors?.sortOrder && (
            <p className="mt-1 text-xs text-destructive">{state.errors.sortOrder[0]}</p>
          )}
        </div>
      </div>

      <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
        <Checkbox
          name="isActive"
          className="size-4"
          checked={values.isActive}
          onCheckedChange={(checked) =>
            setValues((prev) => ({ ...prev, isActive: checked === true }))
          }
        />
        সক্রিয় (সাইটে দেখাবে)
      </label>

      <div className="flex items-center gap-3 pt-1">
        <Button type="submit" disabled={pending}>
          {pending ? (isEdit ? "আপডেট হচ্ছে..." : "তৈরি হচ্ছে...") : isEdit ? "ব্যানার আপডেট করুন" : "ব্যানার তৈরি করুন"}
        </Button>
        {isEdit && (
          <Button asChild variant="ghost">
            <Link href="/admin/banners/all">বাতিল</Link>
          </Button>
        )}
      </div>

      {state.message && !state.errors && (
        <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">
          {state.message}
          {!isEdit && (
            <>
              {" "}
              <Link href="/admin/banners/all" className="font-medium underline">
                ব্যানার লিস্টে যান
              </Link>
            </>
          )}
        </p>
      )}

      {/* আরেকটা ব্যানারের ছবি নেওয়ার জন্য একটাই লুকানো ফাইল ইনপুট */}
      <input
        ref={extraFileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        className="hidden"
        aria-label="আরেকটা ব্যানারের ছবি"
        onChange={(e) => {
          const file = e.target.files?.[0];
          const key = pendingExtraKey.current;
          if (file && key !== null) void uploadExtraImage(key, file);
          e.target.value = "";
        }}
      />
    </form>
    </>
  );
}
