"use client";

import { useActionState, useEffect, useRef, useState, type ReactNode } from "react";

import Link from "next/link";
import { createBanner, updateBanner, type AdminState } from "@/lib/actions/admin";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { ImageUrlInput } from "@/components/shared/image-url-input";
import { ProductLinkPicker } from "@/components/admin/product-link-picker";
import { BannerSizeNote } from "@/components/admin/banner-size-note";
import {
  type BannerPreviewItem,
  type CollageImage,
  type BannerPreviewValues,
} from "@/components/admin/banner-preview";

const POSITION_LABELS: Record<string, string> = {
  HERO: "হিরো স্লাইডার",
  STRIP: "স্ট্রিপ (হিরোর নিচে)",
  PROMO: "প্রোমো কার্ড",
};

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

// নতুন ব্যানার তৈরির পর ফর্ম ও প্রিভিউ এই খালি মানে ফিরে যায়
const EMPTY_VALUES = {
  title: "",
  subtitle: "",
  imageUrl: "",
  linkUrl: "",
  position: "HERO",
  sortOrder: "0",
  isActive: true,
};

export function BannerForm({
  bannerId,
  defaults,
  products = [],
  heading,
  onLiveChange,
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
  /** লাইভ ভ্যালু পরিবর্তন হলে প্যারেন্টকে জানানো (প্রিভিউ আপডেটের জন্য) */
  onLiveChange?: (values: BannerPreviewValues, extras: { key: number; imageUrl: string }[]) => void;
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

  // লাইভ ভ্যালু প্যারেন্টকে জানানোর জন্য ref (identity বদলে লুপ এড়াতে)
  const onLiveChangeRef = useRef(onLiveChange);
  useEffect(() => {
    onLiveChangeRef.current = onLiveChange;
  });
  useEffect(() => {
    onLiveChangeRef.current?.(values, []);
  }, [values]);

  // সফলভাবে নতুন ব্যানার তৈরি হলে পুরো ফর্ম খালি হয় — বারবার ক্লিকে একই ব্যানার ডুপ্লিকেট হয় না
  useEffect(() => {
    if (!isEdit && state.message && !state.errors) {
      setValues(EMPTY_VALUES);
    }
  }, [state, isEdit]);


  // লিংকের বদলে লিস্ট থেকে প্রোডাক্ট বেছে নিলে সরাসরি তার পেজে যাবে
  const selectedProductId =
    products.find((p) => `/products/${p.slug}` === values.linkUrl)?.id ?? "";

  return (
    <>
    <form action={formAction} className="space-y-4">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        {heading}
      </div>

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
        purpose="banners"
        crop={{ aspect: 2.5, targetWidth: 1500, targetHeight: 600, title: "ব্যানার ক্রপ করুন" }}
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
          <ProductLinkPicker
            products={products}
            value={selectedProductId}
            onChange={(productId) => {
              const picked = products.find((p) => p.id === productId);
              setValues((prev) => ({
                ...prev,
                linkUrl: picked ? `/products/${picked.slug}` : "",
              }));
            }}
          />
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
        <div className="flex items-center">
          <BannerSizeNote />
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
        <p className="rounded-lg bg-success-soft p-3 text-sm text-success-hover">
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

    </form>
    </>
  );
}
