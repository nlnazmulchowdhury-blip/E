"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { Store, Upload, Loader2, Calendar, ShieldCheck, MapPin, RefreshCw, MessageCircle } from "lucide-react";
import { uploadImageFile } from "@/components/shared/image-url-input";
import { updateShopSettings } from "@/lib/actions/seller";
import { Button } from "@/components/ui/button";
import { ImageCropModal } from "@/components/shared/image-crop-modal";

type Shop = {
  name: string;
  username: string | null;
  description: string | null;
  address: string | null;
  logoUrl: string | null;
  bannerUrl: string | null;
  bkashNumber: string | null;
  bankName: string | null;
  bankAccountName: string | null;
  bankAccountNo: string | null;
};

export function EditableShopCover({
  shop,
  verified = false,
  weightedRating = 0,
  totalReviews = 0,
  productCount = 0,
  followerCount = 0,
  joinedYear = null,
}: {
  shop: Shop;
  verified?: boolean;
  weightedRating?: number;
  totalReviews?: number;
  productCount?: number;
  followerCount?: number;
  joinedYear?: number | null;
}) {
  const t = useTranslations("SellerShopForm");
  const router = useRouter();
  const [logoUrl, setLogoUrl] = useState(shop.logoUrl);
  const [bannerUrl, setBannerUrl] = useState(shop.bannerUrl);
  const [uploading, setUploading] = useState<"logo" | "banner" | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cropTarget, setCropTarget] = useState<"logo" | "banner" | null>(null);

  async function handleUpload(kind: "logo" | "banner", file: File) {
    setUploading(kind);
    setMessage(null);
    setError(null);
    try {
      const url = await uploadImageFile(file);
      const nextLogo = kind === "logo" ? url : logoUrl;
      const nextBanner = kind === "banner" ? url : bannerUrl;

      const fd = new FormData();
      fd.set("shopName", shop.name);
      fd.set("description", shop.description ?? "");
      fd.set("address", shop.address ?? "");
      fd.set("logoUrl", nextLogo ?? "");
      fd.set("bannerUrl", nextBanner ?? "");
      fd.set("bkashNumber", shop.bkashNumber ?? "");
      fd.set("bankName", shop.bankName ?? "");
      fd.set("bankAccountName", shop.bankAccountName ?? "");
      fd.set("bankAccountNo", shop.bankAccountNo ?? "");

      const res = await updateShopSettings({}, fd);
      if (res.errors) {
        setError(t("coverSaveFailed"));
        return;
      }
      setLogoUrl(nextLogo);
      setBannerUrl(nextBanner);
      setMessage(res.message ?? t("coverSaved"));
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : t("coverUploadFailed"));
    } finally {
      setUploading(null);
    }
  }

  function pick(kind: "logo" | "banner") {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/jpeg,image/png,image/webp,image/gif";
    input.onchange = () => {
      const f = input.files?.[0];
      if (f) handleUpload(kind, f);
    };
    input.click();
  }

  function initials(name: string) {
    return name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0])
      .join("")
      .toUpperCase();
  }

  async function handleCropSave(kind: "logo" | "banner", url: string) {
    const nextLogo = kind === "logo" ? url : logoUrl;
    const nextBanner = kind === "banner" ? url : bannerUrl;
    if (kind === "logo") setLogoUrl(url);
    else setBannerUrl(url);
    setMessage(null);
    setError(null);
    try {
      const fd = new FormData();
      fd.set("shopName", shop.name);
      fd.set("description", shop.description ?? "");
      fd.set("address", shop.address ?? "");
      fd.set("logoUrl", nextLogo ?? "");
      fd.set("bannerUrl", nextBanner ?? "");
      fd.set("bkashNumber", shop.bkashNumber ?? "");
      fd.set("bankName", shop.bankName ?? "");
      fd.set("bankAccountName", shop.bankAccountName ?? "");
      fd.set("bankAccountNo", shop.bankAccountNo ?? "");
      const res = await updateShopSettings({}, fd);
      if (res.errors) {
        setError(t("coverSaveFailed"));
        return;
      }
      setMessage(res.message ?? t("coverSaved"));
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : t("coverSaveFailed"));
    }
  }

  return (
    <div className="space-y-3">
      {/* Banner */}
      <div className="overflow-hidden rounded-2xl">
        {bannerUrl ? (
          <button
            type="button"
            onClick={() => setCropTarget("banner")}
            className="group relative block aspect-[3/1] w-full"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={bannerUrl} alt={shop.name} className="h-full w-full object-cover" />
            <span className="absolute inset-0 flex items-center justify-center bg-black/0 text-white opacity-0 transition-opacity group-hover:bg-black/40 group-hover:opacity-100">
              {uploading === "banner" ? (
                <Loader2 className="size-6 animate-spin" />
              ) : (
                <span className="flex items-center gap-2 rounded-lg bg-white/90 px-3 py-1.5 text-sm font-medium text-foreground">
                  <Upload className="size-4" />
                  {t("coverChange")}
                </span>
              )}
            </span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCropTarget("banner")}
            className="flex aspect-[3/1] w-full items-center justify-center bg-gradient-to-r from-primary/20 via-primary/10 to-primary/5"
          >
            {uploading === "banner" ? (
              <Loader2 className="size-6 animate-spin" />
            ) : (
              <div className="text-center">
                <span className="text-2xl font-bold text-primary/40">{shop.name}</span>
                <p className="mt-2 flex items-center justify-center gap-2 text-sm font-medium text-primary">
                  <Upload className="size-4" />
                  {t("coverAdd")}
                </p>
              </div>
            )}
          </button>
        )}
      </div>

      {/* Profile card */}
      <div className="-mt-6 rounded-2xl border bg-card p-5 shadow-sm sm:-mt-8 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="flex flex-row items-center gap-4 sm:contents">
          {/* Avatar */}
          <button
            type="button"
            onClick={() => setCropTarget("logo")}
            className="group relative flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-primary/30 bg-primary/10"
          >
            {logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logoUrl} alt={shop.name} className="size-full object-cover" />
            ) : (
              <span className="text-2xl font-bold text-primary">
                {initials(shop.name) || <Store className="size-9" />}
              </span>
            )}
            <span className="absolute inset-0 flex items-center justify-center bg-black/0 opacity-0 transition-opacity group-hover:bg-black/40 group-hover:opacity-100">
              {uploading === "logo" ? (
                <Loader2 className="size-5 animate-spin text-white" />
              ) : (
                <Upload className="size-5 text-white" />
              )}
            </span>
          </button>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold">{shop.name}</h1>
              {shop.username && (
                <span className="text-sm font-medium text-muted-foreground">@{shop.username}</span>
              )}
              {verified && (
                <svg viewBox="0 0 24 24" className="size-4" aria-label={t("verifiedBadge")} role="img">
                  {Array.from({ length: 12 }).map((_, i) => {
                    const a = (i * 30 * Math.PI) / 180;
                    const cx = Number((12 + 8.5 * Math.cos(a)).toFixed(4));
                    const cy = Number((12 + 8.5 * Math.sin(a)).toFixed(4));
                    return <circle key={i} cx={cx} cy={cy} r={3.2} fill="#2563eb" />;
                  })}
                  <circle cx="12" cy="12" r="8.2" fill="#2563eb" />
                  <path
                    d="M7.5 12.3 L10.6 15.4 L16.8 9.2"
                    fill="none"
                    stroke="white"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              )}
            </div>
            <div className="mt-1.5 flex items-center gap-2">
              <span className="text-sm font-semibold text-primary">{t("followers", { count: followerCount })}</span>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
              <span className="font-medium text-foreground">
                {t("sellerRatings", { percent: ((weightedRating / 5) * 100).toFixed(0) })}
              </span>
              {totalReviews > 0 && <span>{t("reviewsCount", { count: totalReviews })}</span>}
            </div>
          </div>
          </div>

          <div className="flex shrink-0 gap-2">
            <Button type="button" variant="outline" size="sm">
              {t("follow")}
            </Button>
            <Button type="button" size="sm">
              <MessageCircle className="size-4" />
              {t("chatNow")}
            </Button>
          </div>
        </div>

        {/* metadata badges */}
        <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 border-t pt-4 text-xs text-muted-foreground">
          {joinedYear && (
            <span className="flex items-center gap-1.5">
              <Calendar className="size-3.5" />
              {t("joined", { year: joinedYear })}
            </span>
          )}
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="size-3.5" />
            {t("responseRate", { percent: 95 })}
          </span>
          <span className="flex items-center gap-1.5">
            <MapPin className="size-3.5" />
            {t("shipsFrom", { place: shop.address || "Dhaka" })}
          </span>
          <span className="flex items-center gap-1.5">
            <RefreshCw className="size-3.5" />
            {t("returnDays", { days: 7 })}
          </span>
        </div>
      </div>

      {message && (
        <p className="rounded-lg bg-emerald-50 p-2 text-sm text-emerald-700">{message}</p>
      )}
      {error && <p className="rounded-lg bg-destructive/10 p-2 text-sm text-destructive">{error}</p>}

      {cropTarget && (
        <ImageCropModal
          purpose="shops"
          aspect={cropTarget === "logo" ? 1 : 3}
          shape={cropTarget === "logo" ? "circle" : "rect"}
          targetWidth={cropTarget === "logo" ? 400 : 1200}
          targetHeight={cropTarget === "logo" ? 400 : 400}
          title={cropTarget === "logo" ? t("cropLogo") : t("cropCover")}
          onSave={(url) => {
            handleCropSave(cropTarget, url);
            setCropTarget(null);
          }}
          onClose={() => setCropTarget(null)}
        />
      )}
    </div>
  );
}
