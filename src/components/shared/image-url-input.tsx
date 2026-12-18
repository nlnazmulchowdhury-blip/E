"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { Upload, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { uploadImageFile, type UploadPurpose } from "@/lib/upload-image";
import { ImageCropModal } from "@/components/shared/image-crop-modal";

export { uploadImageFile };

// ছবির URL ইনপুট + লোকাল ফাইল আপলোড বাটন — অ্যাডমিন ও সেলার ফর্মে শেয়ার্ড
// single=true হলে একটিমাত্র ছবি (যেমন ব্যানার), নাহলে প্রতি লাইনে একটি URL
// onValueChange দিলে কন্ট্রোলড হয়ে কাজ করে (লাইভ প্রিভিউর সাথে সিঙ্ক রাখতে)
// dropzone=true হলে পিসি থেকে ছবি বাছার বড় বক্স + সরাসরি ফাইল ইনপুট দেখায়
// crop দিলে ফাইল বাছার সাথে সাথে ক্রপ মডাল খোলে, ক্রপ করা ছবিই আপলোড হয়
export function ImageUrlInput({
  id,
  name,
  defaultValue,
  error,
  single = false,
  value,
  onValueChange,
  dropzone = false,
  placeholder,
  hideLabel = false,
  uploadOnly = false,
  crop,
  purpose = "products",
  invalid = false,
}: {
  id: string;
  name: string;
  defaultValue?: string;
  error?: string;
  single?: boolean;
  value?: string;
  onValueChange?: (value: string) => void;
  /** পিসি থেকে ছবি বাছার বড় বক্স (ড্র্যাগ-ড্রপ + ফাইল ইনপুট) — আপলোড বাটনের বদলে */
  dropzone?: boolean;
  /** single ইনপুটের প্লেসহোল্ডার — না দিলে ডিফল্ট উদাহরণ দেখায়, খালি স্ট্রিং দিলে কিছুই দেখায় না */
  placeholder?: string;
  /** উপরের লেবেল না দেখিয়ে শুধু ইনপুট দেখাবে */
  hideLabel?: boolean;
  /** শুধু আপলোড বাটন দেখাবে, ম্যানুয়াল URL ইনপুট (textarea) লুকাবে */
  uploadOnly?: boolean;
  /** ফাইল বাছার সাথে সাথে ক্রপ করে নেওয়ার সেটিং */
  crop?: { aspect: number; targetWidth: number; targetHeight: number; title: string };
  /** Cloudinary ফোল্ডারের ধরন — প্রোডাক্ট, শপ নাকি ব্যানার */
  purpose?: UploadPurpose;
  /** খালি/অসম্পূর্ণ হলে চারপাশে লাল রিং দেখাবে */
  invalid?: boolean;
}) {
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const t = useTranslations("ImageInput");
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [cropFile, setCropFile] = useState<File | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const fieldRef = useRef<HTMLInputElement | HTMLTextAreaElement>(null);
  const controlled = onValueChange !== undefined;
  const bigPicker = dropzone && single;

  // ইনপুটে (কন্ট্রোলড বা আনকন্ট্রোলড) নতুন URL বসায়
  function applyUrl(url: string) {
    const current = (controlled ? (value ?? "") : (fieldRef.current?.value ?? "")).trim();
    const next = single ? url : current ? `${current}\n${url}` : url;

    if (controlled) {
      onValueChange(next);
    } else {
      const field = fieldRef.current;
      if (field) {
        field.value = next;
        field.dispatchEvent(new Event("input", { bubbles: true }));
      }
    }
  }

  async function handleUpload(file: File) {
    setUploading(true);
    setUploadProgress(0);
    setUploadError(null);
    try {
      const url = await uploadImageFile(file, (pct) => setUploadProgress(pct), purpose);
      applyUrl(url);
    } catch (e) {
      setUploadError(e instanceof Error ? e.message : t("uploadFailed"));
    } finally {
      setUploading(false);
      setUploadProgress(null);
    }
  }

  // ক্রপ সেট করা থাকলে আগে ক্রপ মডাল, নাহলে সরাসরি আপলোড
  function acceptFile(file: File) {
    if (crop) {
      setUploadError(null);
      setCropFile(file);
      return;
    }
    handleUpload(file);
  }

  const fileInput = (
    <input
      ref={fileRef}
      type="file"
      accept="image/jpeg,image/png,image/webp,image/gif,.jpg,.jpeg,.png,.webp,.gif"
      className={
        "hidden"
      }
      onChange={(e) => {
        const f = e.target.files?.[0];
        if (f) acceptFile(f);
        e.target.value = "";
      }}
    />
  );

  return (
    <div>
      <div
        className={cn(
          "mb-1.5 flex items-center justify-between gap-3 rounded-xl border border-transparent p-1 transition-colors",
          invalid && uploadOnly && "border-destructive ring-3 ring-destructive/20"
        )}
      >
        {!hideLabel && !uploadOnly && (
          <Label htmlFor={id}>{single ? t("imageLink") : t("imageLinks")}</Label>
        )}
        <div className="flex items-center gap-2">
          {uploadError && <span className="text-xs text-destructive">{uploadError}</span>}
          {bigPicker ? (
            uploading ? (
              <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Loader2 className="size-3.5 animate-spin" />
                {t("uploading", { percent: uploadProgress ?? 0 })}
              </span>
            ) : null
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={uploading}
              onClick={() => fileRef.current?.click()}
            >
              {uploading ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Upload className="size-4" />
              )}
              {uploading
                ? t("uploading", { percent: uploadProgress ?? 0 })
                : t("upload")}
            </Button>
          )}
        </div>
      </div>

      {bigPicker && (
        <div
          className={cn(
            "mb-2 rounded-xl border border-dashed bg-muted/30 p-3 transition-colors",
            invalid && "border-destructive ring-3 ring-destructive/20"
          )}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const f = e.dataTransfer.files?.[0];
            if (f) acceptFile(f);
          }}
        >
          <div
            role="button"
            tabIndex={0}
            onClick={(e) => {
              if ((e.target as HTMLElement).tagName !== "INPUT") fileRef.current?.click();
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                fileRef.current?.click();
              }
            }}
            className="flex cursor-pointer flex-col items-center justify-center gap-1.5 text-center"
          >
            {value?.trim() ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={value.trim()} alt={t("selectedAlt")} className="h-28 w-full rounded-lg object-cover" />
            ) : (
              <Upload className="size-6 text-muted-foreground" />
            )}
            <span className="text-xs font-medium text-muted-foreground">
              {uploading
                ? t("uploading", { percent: uploadProgress ?? 0 })
                : value?.trim()
                  ? t("chooseOther")
                  : t("choose")}
            </span>
          </div>
          {fileInput}
          {value?.trim() && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="mt-1 h-7 text-xs text-destructive hover:bg-destructive/10"
              onClick={() => onValueChange?.("")}
            >
              {t("remove")}
            </Button>
          )}
        </div>
      )}

      {!bigPicker && fileInput}

      {bigPicker ? (
        // শুধু আপলোড-ড্রপজোন মোডে: ছবির URL লুকানো ইনপুটে রাখা হয় (ফর্ম সাবমিটের জন্য),
        // ম্যানুয়াল URL ইনপুট দেখানো হয় না
        controlled ? (
          <input type="hidden" name={name} value={value ?? ""} readOnly />
        ) : (
          <input
            type="hidden"
            ref={fieldRef as React.Ref<HTMLInputElement>}
            name={name}
            defaultValue={defaultValue ?? ""}
          />
        )
      ) : single ? (
        <Input
          {...(controlled
            ? { value: value ?? "", onChange: (e) => onValueChange(e.target.value) }
            : { ref: fieldRef as React.Ref<HTMLInputElement>, defaultValue })}
          id={id}
          name={name}
          placeholder={placeholder ?? "https://example.com/banner.jpg"}
        />
      ) : uploadOnly ? (
        controlled ? (
          <input type="hidden" name={name} value={value ?? ""} readOnly />
        ) : (
          <input
            type="hidden"
            ref={fieldRef as React.Ref<HTMLInputElement>}
            name={name}
            defaultValue={defaultValue ?? ""}
          />
        )
      ) : (
        <Textarea
          {...(controlled
            ? { value: value ?? "", onChange: (e) => onValueChange(e.target.value) }
            : { ref: fieldRef as React.Ref<HTMLTextAreaElement>, defaultValue })}
          id={id}
          name={name}
          rows={3}
          placeholder=""
        />
      )}
      {error && <p className="mt-1 text-xs text-destructive">{error}</p>}

      {crop && cropFile && (
        <ImageCropModal
          initialFile={cropFile}
          purpose={purpose}
          aspect={crop.aspect}
          targetWidth={crop.targetWidth}
          targetHeight={crop.targetHeight}
          title={crop.title}
          onSave={(url) => {
            applyUrl(url);
            setCropFile(null);
          }}
          onClose={() => setCropFile(null)}
        />
      )}
    </div>
  );
}
