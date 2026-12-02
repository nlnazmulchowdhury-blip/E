"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  createSellerProduct,
  updateSellerProduct,
  type SellerState,
} from "@/lib/actions/seller";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
};

const PREVIEW_HIDDEN_KEY = "seller:productPreviewHidden";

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
}: {
  categories: CategoryOption[];
  defaults?: ProductDefaults;
  productId?: string;
}) {
  const action = productId
    ? updateSellerProduct.bind(null, productId)
    : createSellerProduct;
  const [state, formAction, pending] = useActionState<SellerState, FormData>(action, {});

  const [values, setValues] = useState({
    title: defaults?.title ?? "",
    categoryId: defaults?.categoryId ?? "",
    price: defaults?.price ?? "",
    compareAtPrice: defaults?.compareAtPrice ?? "",
    stock: defaults?.stock ?? "1",
    imageUrls: defaults?.imageUrls ?? "",
    description: defaults?.description ?? "",
  });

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
    <form action={formAction} className="space-y-5 rounded-xl border bg-card p-6">
      <div className="mb-6 flex flex-wrap items-center justify-end gap-3">
        <div className="flex items-center gap-2">
          {showPreview && <PreviewDeviceToggle value={device} onChange={setDevice} />}
          <button
            type="button"
            onClick={() => setShowPreview((v) => !v)}
            aria-pressed={!showPreview}
            aria-label={showPreview ? "প্রিভিউ লুকান" : "প্রিভিউ দেখান"}
            title={showPreview ? "প্রিভিউ লুকান" : "প্রিভিউ দেখান"}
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
          <Label htmlFor="title">প্রোডাক্টের নাম</Label>
          <Input
            id="title"
            name="title"
            value={values.title}
            onChange={(e) => setValues((prev) => ({ ...prev, title: e.target.value }))}
            placeholder="যেমন: পাঞ্জাবি প্রিমিয়াম কটন"
          />
          {state.errors?.title && (
            <p className="text-xs text-destructive">{state.errors.title[0]}</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="categoryId">ক্যাটাগরি</Label>
          <div ref={catRef} className="relative">
            <input type="hidden" name="categoryId" value={values.categoryId} />
            <button
              type="button"
              id="categoryId"
              onClick={() => setCatOpen((v) => !v)}
              className="flex h-10 w-full items-center justify-between rounded-xl border border-border bg-card px-4 text-sm shadow-sm transition focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            >
              <span className={values.categoryId ? "text-foreground" : "text-muted-foreground"}>
                {values.categoryId
                  ? categories.find((c) => c.id === values.categoryId)?.name ?? "— ক্যাটাগরি নির্বাচন করুন —"
                  : "— ক্যাটাগরি নির্বাচন করুন —"}
              </span>
              <ChevronDown className="size-4 text-muted-foreground" />
            </button>
            {catOpen && (
              <div className="absolute z-50 mt-2 w-full overflow-hidden rounded-xl border bg-card shadow-lg">
                <button
                  type="button"
                  onClick={() => {
                    setValues((prev) => ({ ...prev, categoryId: "" }));
                    setCatOpen(false);
                  }}
                  className="block w-full border-b px-4 py-2.5 text-left text-sm text-muted-foreground transition hover:bg-muted"
                >
                  — ক্যাটাগরি নির্বাচন করুন —
                </button>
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
          {state.errors?.categoryId && (
            <p className="text-xs text-destructive">{state.errors.categoryId[0]}</p>
          )}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-2">
          <Label htmlFor="price">দাম (৳)</Label>
          <Input
            id="price"
            name="price"
            type="number"
            min="0"
            step="0.01"
            value={values.price}
            onChange={(e) => setValues((prev) => ({ ...prev, price: e.target.value }))}
            placeholder="0"
          />
          {state.errors?.price && (
            <p className="text-xs text-destructive">{state.errors.price[0]}</p>
          )}
        </div>
        <div className="space-y-2">
          <Label htmlFor="compareAtPrice">আগের দাম (ঐচ্ছিক)</Label>
          <Input
            id="compareAtPrice"
            name="compareAtPrice"
            type="number"
            min="0"
            step="0.01"
            value={values.compareAtPrice}
            onChange={(e) => setValues((prev) => ({ ...prev, compareAtPrice: e.target.value }))}
            placeholder="0"
          />
          {state.errors?.compareAtPrice && (
            <p className="text-xs text-destructive">{state.errors.compareAtPrice[0]}</p>
          )}
        </div>
        <div className="space-y-2">
          <Label htmlFor="stock">স্টক</Label>
          <Input
            id="stock"
            name="stock"
            type="number"
            min="0"
            step="1"
            value={values.stock}
            onChange={(e) => setValues((prev) => ({ ...prev, stock: e.target.value }))}
            placeholder="1"
          />
          {state.errors?.stock && (
            <p className="text-xs text-destructive">{state.errors.stock[0]}</p>
          )}
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="description">বিবরণ</Label>
        <Textarea
          id="description"
          name="description"
          rows={4}
          value={values.description}
          onChange={(e) => setValues((prev) => ({ ...prev, description: e.target.value }))}
          placeholder="প্রোডাক্টের বিস্তারিত — কাপড়, সাইজ, রঙ, ডেলিভারি সময়..."
        />
        {state.errors?.description && (
          <p className="text-xs text-destructive">{state.errors.description[0]}</p>
        )}
      </div>

      <ImageUrlInput
        id="imageUrls"
        name="imageUrls"
        value={values.imageUrls}
        onValueChange={(v) => setValues((prev) => ({ ...prev, imageUrls: v }))}
        error={state.errors?.imageUrls?.[0]}
      />

      <div className="flex items-center gap-3 pt-1">
        <Button type="submit" disabled={pending}>
          {pending ? "জমা হচ্ছে..." : productId ? "আপডেট করুন" : "প্রোডাক্ট যোগ করুন"}
        </Button>
        <Button asChild variant="outline">
          <Link href="/seller/products">বাতিল</Link>
        </Button>
      </div>

      {state.message && !state.errors && (
        <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">{state.message}</p>
      )}
    </form>
  );
}
