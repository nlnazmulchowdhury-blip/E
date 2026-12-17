"use client";

import { useEffect, useRef, useState } from "react";
import { Upload, X, ZoomIn, ZoomOut, Check, Loader2 } from "lucide-react";
import { uploadImageFile, type UploadPurpose } from "@/lib/upload-image";
import { Button } from "@/components/ui/button";

type Props = {
  aspect: number;
  shape?: "rect" | "circle";
  targetWidth: number;
  targetHeight: number;
  title: string;
  /** সরাসরি একটি ফাইল দিলে মডাল খোলার সাথে সাথেই সেটি লোড হয়ে যায় */
  initialFile?: File | null;
  /** Cloudinary ফোল্ডারের ধরন — প্রোডাক্ট, শপ নাকি ব্যানার */
  purpose?: UploadPurpose;
  onSave: (url: string) => void;
  onClose: () => void;
};

export function ImageCropModal({
  aspect,
  shape = "rect",
  targetWidth,
  targetHeight,
  title,
  initialFile = null,
  purpose = "products",
  onSave,
  onClose,
}: Props) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragStart = useRef({ x: 0, y: 0, ox: 0, oy: 0 });
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const objectUrlRef = useRef<string | null>(null);

  // crop frame size
  const W = 300;
  const H = Math.round(W / aspect);
  // outer viewport (shows image beyond crop frame)
  const PAD = 40;
  const OW = W + PAD * 2;
  const OH = H + PAD * 2;
  const cropLeft = PAD;
  const cropTop = PAD;

  function handleFile(file: File) {
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    setError(null);
    const url = URL.createObjectURL(file);
    objectUrlRef.current = url;
    const image = new Image();
    image.onload = () => {
      setImg(image);
      setZoom(1);
      setOffset({ x: 0, y: 0 });
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      objectUrlRef.current = null;
      setImg(null);
      setError("ছবিটি পড়া যায়নি — অন্য ছবি বাছুন");
    };
    image.src = url;
  }

  // বাইরে থেকে ফাইল দিলে সাথে সাথে লোড করো
  useEffect(() => {
    if (initialFile) handleFile(initialFile);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFile]);

  // মডাল বন্ধ হলে অস্থায়ী ছবির URL ছেড়ে দাও
  useEffect(() => {
    return () => {
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    };
  }, []);

  const baseScale = img ? Math.max(W / img.naturalWidth, H / img.naturalHeight) : 1;
  // পুরো ছবি ফ্রেমে ঢোকানোর মাপ — ১ এর নিচেও স্লাইডার নামানো যাবে, তাই ছবি ছোটও করা যায়
  const minZoom = img
    ? Math.max(0.05, Math.min(W / img.naturalWidth, H / img.naturalHeight) / baseScale)
    : 1;
  const scale = baseScale * zoom;
  const dispW = img ? img.naturalWidth * scale : 0;
  const dispH = img ? img.naturalHeight * scale : 0;
  // image top-left in outer coords
  const imgLeft = OW / 2 - dispW / 2 + offset.x;
  const imgTop = OH / 2 - dispH / 2 + offset.y;

  function clampOffset(ox: number, oy: number) {
    const maxOx = Math.max(0, (dispW - W) / 2);
    const maxOy = Math.max(0, (dispH - H) / 2);
    return { x: Math.max(-maxOx, Math.min(maxOx, ox)), y: Math.max(-maxOy, Math.min(maxOy, oy)) };
  }

  const onMouseDown = (e: React.MouseEvent) => {
    if (!img) return;
    setDragging(true);
    dragStart.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y };
  };
  const onMouseMove = (e: React.MouseEvent) => {
    if (!dragging) return;
    const dx = e.clientX - dragStart.current.x;
    const dy = e.clientY - dragStart.current.y;
    setOffset(clampOffset(dragStart.current.ox + dx, dragStart.current.oy + dy));
  };
  const onMouseUp = () => setDragging(false);

  const onTouchStart = (e: React.TouchEvent) => {
    if (!img) return;
    const t = e.touches[0];
    setDragging(true);
    dragStart.current = { x: t.clientX, y: t.clientY, ox: offset.x, oy: offset.y };
  };
  const onTouchMove = (e: React.TouchEvent) => {
    if (!dragging) return;
    const t = e.touches[0];
    const dx = t.clientX - dragStart.current.x;
    const dy = t.clientY - dragStart.current.y;
    setOffset(clampOffset(dragStart.current.ox + dx, dragStart.current.oy + dy));
  };

  async function handleSave() {
    if (!img) return;
    setUploading(true);
    setError(null);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = targetWidth;
      canvas.height = targetHeight;
      const ctx = canvas.getContext("2d")!;
      // ছবি ফ্রেমের চেয়ে ছোট হলে খালি জায়গা কালো থাকবে (প্রিভিউর মতোই)
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, targetWidth, targetHeight);
      const sx = (cropLeft - imgLeft) / scale;
      const sy = (cropTop - imgTop) / scale;
      const sw = W / scale;
      const sh = H / scale;
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetWidth, targetHeight);
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("crop failed"))), "image/jpeg", 0.92);
      });
      const file = new File([blob], "cropped.jpg", { type: "image/jpeg" });
      const url = await uploadImageFile(file, undefined, purpose);
      onSave(url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "সেভ ব্যর্থ হয়েছে");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div className="w-full max-w-lg rounded-2xl bg-card p-4 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button onClick={onClose} className="rounded-full p-1 hover:bg-muted">
            <X className="size-5" />
          </button>
        </div>

        {!img ? (
          <label
            className="flex h-40 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed bg-muted/30"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const f = e.dataTransfer.files?.[0];
              if (f) handleFile(f);
            }}
          >
            <Upload className="size-6 text-muted-foreground" />
            <span className="mt-2 text-sm text-muted-foreground">ছবি বাছুন (বা এখানে ড্র্যাগ করুন)</span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleFile(f);
              }}
            />
          </label>
        ) : (
          <>
            <div
              className="relative mx-auto overflow-hidden rounded-xl bg-black/80"
              style={{ width: OW, height: OH, touchAction: "none" }}
              onMouseDown={onMouseDown}
              onMouseMove={onMouseMove}
              onMouseUp={onMouseUp}
              onMouseLeave={onMouseUp}
              onTouchStart={onTouchStart}
              onTouchMove={onTouchMove}
              onTouchEnd={onMouseUp}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={img.src}
                alt=""
                draggable={false}
                style={{
                  position: "absolute",
                  width: dispW,
                  height: dispH,
                  left: imgLeft,
                  top: imgTop,
                  maxWidth: "none",
                }}
              />
              {/* crop frame: dimmed overlay outside (rectangular, matches save region) + thin frame inside */}
              <div
                className="pointer-events-none absolute"
                style={{
                  left: cropLeft,
                  top: cropTop,
                  width: W,
                  height: H,
                  borderRadius: 0,
                  boxShadow: "0 0 0 9999px rgba(0,0,0,0.6), inset 0 0 0 2px rgba(255,255,255,0.95)",
                }}
              />
              {shape === "circle" && (
                <div
                  className="pointer-events-none absolute"
                  style={{
                    left: cropLeft,
                    top: cropTop,
                    width: W,
                    height: H,
                    borderRadius: "50%",
                    border: "2px dashed rgba(255,255,255,0.8)",
                  }}
                />
              )}
            </div>
            <p className="mt-2 text-center text-xs text-muted-foreground">
              টেনে পজিশন ঠিক করুন, স্লাইডার দিয়ে ছবি ছোট-বড় করুন — বাইরের অংশ কেটে যাবে
            </p>

            <div className="mt-3 flex items-center gap-3">
              <ZoomOut className="size-4 text-muted-foreground" />
              <input
                type="range"
                min={Number(minZoom.toFixed(3))}
                max={3}
                step={0.01}
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
                className="flex-1"
              />
              <ZoomIn className="size-4 text-muted-foreground" />
            </div>

            <div className="mt-4 flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => { setImg(null); setZoom(1); setOffset({ x: 0, y: 0 }); }}>
                অন্য ছবি
              </Button>
              <Button type="button" onClick={handleSave} disabled={uploading}>
                {uploading ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
                {uploading ? "সেভ হচ্ছে..." : "সেভ করুন"}
              </Button>
            </div>
          </>
        )}

        {error && <p className="mt-2 text-sm text-destructive">{error}</p>}
      </div>
    </div>
  );
}
