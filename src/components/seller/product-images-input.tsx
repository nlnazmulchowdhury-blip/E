"use client";

import { useRef, useState } from "react";
import { Loader2, Plus, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { uploadImageFile } from "@/lib/upload-image";

// দারাজ স্টাইলের প্রোডাক্ট ছবি আপলোড: বর্গাকার "+" বক্সে ক্লিক/ড্রপ করে ছবি যোগ হয়,
// আপলোড হওয়া ছবি ছোট বর্গাকার থাম্বনেইলে দেখা যায়। মান newline-দিয়ে আলাদা URL স্ট্রিং।
export function ProductImagesInput({
  id,
  name,
  value,
  onValueChange,
  invalid = false,
  error,
}: {
  id: string;
  name: string;
  value: string;
  onValueChange: (value: string) => void;
  invalid?: boolean;
  error?: string;
}) {
  const urls = value
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  const [uploading, setUploading] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  async function uploadFiles(files: File[]) {
    if (files.length === 0) return;
    setUploadError(null);
    setUploading((n) => n + files.length);
    let added: string[] = [];
    for (const file of files) {
      try {
        const url = await uploadImageFile(file, undefined, "products");
        added = [...added, url];
        onValueChange([...urls, ...added].join("\n"));
      } catch (e) {
        setUploadError(e instanceof Error ? e.message : "ছবি আপলোড হয়নি");
      } finally {
        setUploading((n) => Math.max(0, n - 1));
      }
    }
  }

  function removeAt(index: number) {
    onValueChange(urls.filter((_, i) => i !== index).join("\n"));
  }

  const tileClass = "size-24 sm:size-28 shrink-0 rounded-xl";

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2.5">
        {urls.map((url, i) => (
          <div
            key={`${url}-${i}`}
            className={cn(tileClass, "group relative overflow-hidden border bg-white")}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={url}
              alt={`প্রোডাক্টের ছবি ${i + 1}`}
              className="size-full object-cover"
            />
            <button
              type="button"
              onClick={() => removeAt(i)}
              aria-label={`ছবি ${i + 1} সরান`}
              className="absolute right-1 top-1 flex size-6 items-center justify-center rounded-full bg-black/60 text-white transition-colors hover:bg-destructive"
            >
              <X className="size-3.5" strokeWidth={2} />
            </button>
          </div>
        ))}

        <div
          role="button"
          tabIndex={0}
          onClick={() => fileRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              fileRef.current?.click();
            }
          }}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            void uploadFiles(Array.from(e.dataTransfer.files ?? []));
          }}
          aria-label="ছবি যোগ করুন"
          className={cn(
            tileClass,
            "flex cursor-pointer flex-col items-center justify-center gap-1 border-2 border-dashed bg-muted/20 text-muted-foreground transition-colors hover:border-primary hover:bg-primary-soft hover:text-primary",
            invalid ? "border-destructive ring-3 ring-destructive/20" : "border-border"
          )}
        >
          {uploading > 0 ? (
            <Loader2 className="size-6 animate-spin" strokeWidth={1.8} />
          ) : (
            <Plus className="size-7" strokeWidth={1.8} />
          )}
        </div>
      </div>

      <input
        ref={fileRef}
        id={id}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif,.jpg,.jpeg,.png,.webp,.gif"
        multiple
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          if (files.length) void uploadFiles(files);
          e.target.value = "";
        }}
      />
      <input type="hidden" name={name} value={value} readOnly />

      {uploadError && <p className="text-xs text-destructive">{uploadError}</p>}
      {!uploadError && uploading > 0 && (
        <p className="text-xs text-muted-foreground">ছবি আপলোড হচ্ছে…</p>
      )}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
