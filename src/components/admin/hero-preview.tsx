"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Eye, EyeOff } from "lucide-react";
import { cn } from "@/lib/utils";
import type { SlideImage, BannerSlide } from "@/components/home/hero-slider";
import { HeroSlider } from "@/components/home/hero-slider";
import {
  PreviewDeviceToggle,
  type PreviewDevice,
} from "@/components/admin/product-preview";

const PREVIEW_HIDDEN_KEY = "admin:bannerPreviewHidden";

export function AdminHeroPreview({
  images,
  banners,
  actions,
  intervalSeconds,
}: {
  images: SlideImage[];
  banners: BannerSlide[];
  /** হোমপেজের মতো একই অটোপ্লে বিরতি */
  intervalSeconds?: number;
  /** ভিউ টগলের পাশে বসানো অতিরিক্ত বাটন (যেমন: সব ব্যানার) */
  actions?: ReactNode;
}) {
  const [device, setDevice] = useState<PreviewDevice>("desktop");
  // সার্ভারে localStorage থাকে না, তাই প্রথম রেন্ডারে সবসময় true রাখতে হয়
  const [showPreview, setShowPreview] = useState(true);
  // ফোন/ট্যাবে কন্ট্রোলগুলো উপরের অ্যাডমিন বারে বসে (AdminNav-এর স্লট)
  const [mobileSlot, setMobileSlot] = useState<HTMLElement | null>(null);
  const savedLoaded = useRef(false);
  useEffect(() => {
    setMobileSlot(document.getElementById("admin-nav-actions"));
  }, []);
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

  const frameWidth =
    device === "mobile"
      ? "max-w-[390px]"
      : device === "tablet"
        ? "max-w-[768px]"
        : "max-w-7xl";

  // একই কন্ট্রোল ডেস্কটপে বারের ভেতরে, ফোনে উপরের অ্যাডমিন বারে (আইকন-অনলি)
  const controls = (compact: boolean) => (
    <>
      <PreviewDeviceToggle
        value={device}
        onChange={setDevice}
        iconOnly={compact}
      />
      <button
        type="button"
        onClick={() => setShowPreview((v) => !v)}
        aria-pressed={!showPreview}
        aria-label={showPreview ? "প্রিভিউ লুকান" : "প্রিভিউ দেখান"}
        title={showPreview ? "প্রিভিউ লুকান" : "প্রিভিউ দেখান"}
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-lg border bg-card transition-colors",
          showPreview
            ? "text-muted-foreground hover:bg-muted hover:text-foreground"
            : "border-primary/40 bg-primary/10 text-primary"
        )}
      >
        {showPreview ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
      {actions}
    </>
  );

  return (
    <div className="border-b bg-white">
      <div className="mx-auto hidden max-w-7xl items-center justify-end gap-2 px-4 py-2 md:flex">
        {controls(false)}
      </div>
      {mobileSlot &&
        createPortal(
          <div className="flex items-center gap-1.5 md:hidden">{controls(true)}</div>,
          mobileSlot
        )}
      {showPreview && (
        <div className="flex justify-center px-4 pb-4">
          <div className={cn("w-full transition-all", frameWidth)}>
            <HeroSlider images={images} banners={banners} device={device} intervalSeconds={intervalSeconds} />
          </div>
        </div>
      )}
    </div>
  );
}
