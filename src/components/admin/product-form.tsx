"use client";

import { useActionState, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { createProduct, updateProduct, type AdminState } from "@/lib/actions/admin";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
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

const PREVIEW_HIDDEN_KEY = "admin:productPreviewHidden";

export type ProductFormDefaults = {
  title: string;
  categoryId: string;
  price: string;
  compareAtPrice: string;
  stock: string;
  description: string;
  imageUrls: string;
  isFlashSale: boolean;
  flashSalePrice: string;
  status: string;
};

function toLines(text: string) {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

export function ProductForm({
  categories,
  productId,
  defaults,
  heading,
  stockReadOnly = false,
}: {
  categories: CategoryOption[];
  productId?: string;
  defaults?: ProductFormDefaults;
  /** পেজের টাইটেল রো — ডানপাশে ভিউ টগল বসে */
  heading?: ReactNode;
  /** ভ্যারিয়েন্টযুক্ত প্রোডাক্টে স্টক ভ্যারিয়েন্ট থেকে আসে — ফর্মে বদলানো যায় না */
  stockReadOnly?: boolean;
}) {
  const action = productId ? updateProduct.bind(null, productId) : createProduct;
  const [state, formAction, pending] = useActionState<AdminState, FormData>(action, {});
  const isEdit = !!productId;

  // ফর্ম ও লাইভ প্রিভিউ একই স্টেট থেকে চলে — যেকোনো জায়গায় লিখলে দুটোই আপডেট হয়
  const [values, setValues] = useState({
    title: defaults?.title ?? "",
    categoryId: defaults?.categoryId ?? "",
    price: defaults?.price ?? "",
    compareAtPrice: defaults?.compareAtPrice ?? "",
    stock: defaults?.stock ?? "",
    imageUrls: defaults?.imageUrls ?? "",
    description: defaults?.description ?? "",
    isFlashSale: defaults?.isFlashSale ?? false,
    flashSalePrice: defaults?.flashSalePrice ?? "",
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
  // সার্ভারে localStorage থাকে না, তাই প্রথম রেন্ডারে সবসময় true রাখতে হয় —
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
    <form action={formAction} className="space-y-4">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        {heading}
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
              isFlashSale: values.isFlashSale,
              flashSalePrice: values.flashSalePrice,
            }}
            onChange={applyPreviewEdit}
          />
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Input
            id="title"
            name="title"
            placeholder="প্রোডাক্টের নাম"
            aria-label="প্রোডাক্টের নাম"
            value={values.title}
            onChange={(e) => setValues((prev) => ({ ...prev, title: e.target.value }))}
          />
          {state.errors?.title && (
            <p className="mt-1 text-xs text-destructive">{state.errors.title[0]}</p>
          )}
        </div>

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
                ? categories.find((c) => c.id === values.categoryId)?.name ?? "ক্যাটাগরি"
                : "ক্যাটাগরি"}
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
                ক্যাটাগরি
              </button>
              <div className="max-h-60 overflow-auto py-1">
                {categories.map((c) => (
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
          {state.errors?.categoryId && (
            <p className="mt-1 text-xs text-destructive">{state.errors.categoryId[0]}</p>
          )}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <Input
            id="price"
            name="price"
            type="number"
            min="0"
            step="0.01"
            placeholder="দাম (৳)"
            aria-label="দাম (৳)"
            value={values.price}
            onChange={(e) => setValues((prev) => ({ ...prev, price: e.target.value }))}
          />
          {state.errors?.price && (
            <p className="mt-1 text-xs text-destructive">{state.errors.price[0]}</p>
          )}
        </div>
        <div>
          <Input
            id="compareAtPrice"
            name="compareAtPrice"
            type="number"
            min="0"
            step="0.01"
            placeholder="পুরনো দাম"
            aria-label="পুরনো দাম"
            value={values.compareAtPrice}
            onChange={(e) =>
              setValues((prev) => ({ ...prev, compareAtPrice: e.target.value }))
            }
          />
          {state.errors?.compareAtPrice && (
            <p className="mt-1 text-xs text-destructive">{state.errors.compareAtPrice[0]}</p>
          )}
        </div>
        <div>
          <Input
            id="stock"
            name="stock"
            type="number"
            min="0"
            step="1"
            placeholder="স্টক (পিস)"
            aria-label="স্টক (পিস)"
            value={values.stock}
            readOnly={stockReadOnly}
            onChange={(e) => setValues((prev) => ({ ...prev, stock: e.target.value }))}
          />
          {stockReadOnly && (
            <p className="mt-1 text-xs text-muted-foreground">
              ভ্যারিয়েন্টের স্টকের যোগফল — ভ্যারিয়েন্ট থেকে বদলান
            </p>
          )}
          {state.errors?.stock && (
            <p className="mt-1 text-xs text-destructive">{state.errors.stock[0]}</p>
          )}
        </div>
      </div>

      <div>
        <Textarea
          id="description"
          name="description"
          rows={4}
          placeholder="বিবরণ"
          aria-label="বিবরণ"
          value={values.description}
          onChange={(e) => setValues((prev) => ({ ...prev, description: e.target.value }))}
        />
        {state.errors?.description && (
          <p className="mt-1 text-xs text-destructive">{state.errors.description[0]}</p>
        )}
      </div>

      <ImageUrlInput
        id="imageUrls"
        name="imageUrls"
        value={values.imageUrls}
        onValueChange={(v) => setValues((prev) => ({ ...prev, imageUrls: v }))}
        error={state.errors?.imageUrls?.[0]}
      />

      <div className="rounded-xl border bg-card p-4">
        <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
          <Checkbox
            name="isFlashSale"
            className="size-4"
            checked={values.isFlashSale}
            onCheckedChange={(checked) =>
              setValues((prev) => ({ ...prev, isFlashSale: checked === true }))
            }
          />
          ফ্ল্যাশ সেলে দেখান
        </label>
        <div className="mt-3 max-w-56">
          <Label htmlFor="flashSalePrice">ফ্ল্যাশ সেল দাম (৳)</Label>
          <Input
            id="flashSalePrice"
            name="flashSalePrice"
            type="number"
            min="0"
            step="0.01"
            placeholder="1999"
            value={values.flashSalePrice}
            onChange={(e) =>
              setValues((prev) => ({ ...prev, flashSalePrice: e.target.value }))
            }
          />
          {state.errors?.flashSalePrice && (
            <p className="mt-1 text-xs text-destructive">{state.errors.flashSalePrice[0]}</p>
          )}
        </div>
      </div>

      <div>
        <Label htmlFor="status">স্ট্যাটাস</Label>
        <select
          id="status"
          name="status"
          className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
          defaultValue={defaults?.status ?? "APPROVED"}
        >
          <option value="APPROVED">অনুমোদিত (সাইটে দেখাবে)</option>
          <option value="PENDING">অনুমোদন অপেক্ষায়</option>
          <option value="INACTIVE">নিষ্ক্রিয়</option>
        </select>
        {state.errors?.status && (
          <p className="mt-1 text-xs text-destructive">{state.errors.status[0]}</p>
        )}
      </div>

      <div className="flex items-center gap-3 pt-1">
        <Button type="submit" disabled={pending}>
          {pending ? (isEdit ? "আপডেট হচ্ছে..." : "তৈরি হচ্ছে...") : isEdit ? "প্রোডাক্ট আপডেট করুন" : "প্রোডাক্ট তৈরি করুন"}
        </Button>
        <Button asChild variant="ghost">
          <Link href="/admin/products">বাতিল</Link>
        </Button>
      </div>

      {state.message && !state.errors && (
        <p className="rounded-lg bg-success-soft p-3 text-sm text-success-hover">
          {state.message}{" "}
          <Link href="/admin/products" className="font-medium underline">
            প্রোডাক্ট লিস্টে যান
          </Link>
        </p>
      )}
    </form>
  );
}
