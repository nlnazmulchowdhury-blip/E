"use client";

import { useRef, useState } from "react";
import { Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";

// পিসি থেকে ছবি আপলোড করে তার URL ফেরত দেয় — একাধিক জায়গায় দরকার হয়
export async function uploadImageFile(file: File): Promise<string> {
  const fd = new FormData();
  fd.append("file", file);
  const res = await fetch("/api/upload", { method: "POST", body: fd });
  const data = (await res.json()) as { url?: string; error?: string };
  if (!res.ok || !data.url) throw new Error(data.error ?? "আপলোড ব্যর্থ হয়েছে");
  return data.url;
}

// ছবির URL ইনপুট + লোকাল ফাইল আপলোড বাটন — অ্যাডমিন ও সেলার ফর্মে শেয়ার্ড
// single=true হলে একটিমাত্র ছবি (যেমন ব্যানার), নাহলে প্রতি লাইনে একটি URL
// onValueChange দিলে কন্ট্রোলড হয়ে কাজ করে (লাইভ প্রিভিউর সাথে সিঙ্ক রাখতে)
// dropzone=true হলে পিসি থেকে ছবি বাছার বড় বক্স + সরাসরি ফাইল ইনপুট দেখায়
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
}) {
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const fieldRef = useRef<HTMLInputElement | HTMLTextAreaElement>(null);
  const controlled = onValueChange !== undefined;
  const bigPicker = dropzone && single;

  async function handleUpload(file: File) {
    setUploading(true);
    setUploadError(null);
    try {
      const url = await uploadImageFile(file);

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
    } catch (e) {
      setUploadError(e instanceof Error ? e.message : "আপলোড ব্যর্থ হয়েছে");
    } finally {
      setUploading(false);
    }
  }

  const fileInput = (
    <input
      ref={fileRef}
      type="file"
      accept="image/jpeg,image/png,image/webp,image/gif"
      className={
        "hidden"
      }
      onChange={(e) => {
        const f = e.target.files?.[0];
        if (f) handleUpload(f);
        e.target.value = "";
      }}
    />
  );

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-3">
        {!hideLabel && (
          <Label htmlFor={id}>{single ? "ছবির লিংক" : "ছবির লিংক (প্রতি লাইনে একটি)"}</Label>
        )}
        <div className="flex items-center gap-2">
          {uploadError && <span className="text-xs text-destructive">{uploadError}</span>}
          {bigPicker ? (
            uploading ? (
              <span className="text-xs text-muted-foreground">আপলোড হচ্ছে...</span>
            ) : null
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={uploading}
              onClick={() => fileRef.current?.click()}
            >
              <Upload className="size-4" />
              {uploading ? "আপলোড হচ্ছে..." : "ছবি আপলোড"}
            </Button>
          )}
        </div>
      </div>

      {bigPicker && (
        <div
          className="mb-2 rounded-xl border border-dashed bg-muted/30 p-3"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const f = e.dataTransfer.files?.[0];
            if (f) handleUpload(f);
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
              <img src={value.trim()} alt="নির্বাচিত ছবি" className="h-28 w-full rounded-lg object-cover" />
            ) : (
              <Upload className="size-6 text-muted-foreground" />
            )}
            <span className="text-xs font-medium text-muted-foreground">
              {uploading
                ? "আপলোড হচ্ছে..."
                : value?.trim()
                  ? "পিসি থেকে অন্য ছবি বাছুন (বা এখানে ড্র্যাগ করুন)"
                  : "পিসি থেকে ছবি বাছুন (বা এখানে ড্র্যাগ করুন)"}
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
              ছবি সরান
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
      ) : (
        <Textarea
          {...(controlled
            ? { value: value ?? "", onChange: (e) => onValueChange(e.target.value) }
            : { ref: fieldRef as React.Ref<HTMLTextAreaElement>, defaultValue })}
          id={id}
          name={name}
          rows={3}
          placeholder={"https://example.com/image1.jpg\nhttps://example.com/image2.jpg"}
        />
      )}
      {error && <p className="mt-1 text-xs text-destructive">{error}</p>}
    </div>
  );
}
