"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ImageIcon, Upload, X, Zap } from "lucide-react";
import type { PreviewDevice } from "@/components/admin/product-preview";
import { cn } from "@/lib/utils";

export type BannerPreviewItem = {
  id: string;
  title: string | null;
  subtitle: string | null;
  imageUrl: string;
  linkUrl: string | null;
  position: string;
  isActive: boolean;
};

export type BannerPreviewValues = {
  title: string;
  subtitle: string;
  imageUrl: string;
  linkUrl: string;
  position: string;
  isActive: boolean;
};

export type CollageImage = { url: string; title: string };

function Highlight({ children }: { children: ReactNode }) {
  return (
    <span className="inline-block -rotate-1 rounded-xl bg-brand px-3 pt-0.5 pb-1 text-[#111827]">
      {children}
    </span>
  );
}

// হোমপেজের হিরো স্লাইডার যেভাবে তৈরি — সেই একই তিনটি ডিফল্ট স্লাইড
const BUILTIN_SLIDES: { headline: ReactNode; sub: string; cta: string; secondary?: string }[] = [
  {
    headline: (
      <>
        আপনার পছন্দের সবকিছু,
        <br />
        <Highlight>এক ক্লিকেই ঘরে</Highlight>
      </>
    ),
    sub: "হাজারো ভেরিফাইড সেলারের হাজারো প্রোডাক্ট — ক্যাশ অন ডেলিভারি, দ্রুত ডেলিভারি আর সহজ রিটার্ন।",
    cta: "শপিং শুরু করুন",
    secondary: "সব প্রোডাক্ট",
  },
  {
    headline: (
      <>
        <Highlight>WELCOME10</Highlight>
        <br /> কুপন ব্যবহার করুন, বাঁচান আরও বেশি
      </>
    ),
    sub: "সর্বনিম্ন ১,০০০৳ অর্ডারে ১০% ছাড় — চেকআউটে WELCOME10 কুপন দিন।",
    cta: "এখনই শপিং করুন",
  },
  {
    headline: (
      <>
        দ্রুত ডেলিভারি,
        <br />
        <Highlight>নিরাপদ পেমেন্ট</Highlight>
      </>
    ),
    sub: "ঢাকায় এক্সপ্রেস ডেলিভারি ১২০৳ থেকে • bKash, Nagad, SSLCommerz • ক্যাশ অন ডেলিভারি • ৭ দিনের রিটার্ন",
    cta: "অর্ডার করুন",
  },
];

function ImageOrPlaceholder({ image, label }: { image: string; label: string }) {
  if (image) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={image} alt="" className="size-full object-contain" />
    );
  }
  return (
    <span className="flex size-full flex-col items-center justify-center gap-1.5 text-muted-foreground/60">
      <ImageIcon className="size-6" />
      <span className="px-1 text-center text-[10px] font-medium">{label}</span>
    </span>
  );
}

function InactiveBadge() {
  return (
    <span className="absolute top-2 right-2 z-20 rounded bg-black/60 px-2 py-0.5 text-[10px] font-semibold text-white">
      নিষ্ক্রিয় — সাইটে দেখাবে না
    </span>
  );
}

function RemoveButton({ onRemove }: { onRemove: () => void }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onRemove();
      }}
      aria-label="অতিরিক্ত ব্যানার সরান"
      className="absolute top-2 right-2 z-20 flex size-6 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80"
    >
      <X className="size-3.5" />
    </button>
  );
}

/** হোমপেজের হিরো কোলাজ (ডানে ভাসমান ছবিগুলো) */
function Collage({ images }: { images: CollageImage[] }) {
  const main = images[0];
  const rest = images.slice(1, 3);
  return (
    <div className="relative hidden h-56 w-72 shrink-0 sm:block">
      <div
        aria-hidden
        className="absolute top-1/2 right-2 size-56 -translate-y-1/2 rounded-full bg-brand/25 blur-2xl"
      />
      <div
        aria-hidden
        className="absolute bottom-1 left-1/2 h-6 w-48 -translate-x-1/2 rounded-[50%] bg-black/15 blur-[2px]"
      />
      <div
        aria-hidden
        className="absolute top-4 -left-1 size-16 rounded-full border-4 border-brand/40"
      />
      <div
        aria-hidden
        className="absolute right-10 bottom-7 flex size-10 rotate-12 items-center justify-center rounded-lg bg-brand shadow-md"
      >
        <Zap className="size-5 text-[#111827]" />
      </div>
      {main ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={main.url}
          alt=""
          className="absolute top-1/2 left-[36%] z-10 size-36 -translate-y-1/2 -rotate-3 rounded-2xl border-4 border-white object-cover shadow-xl"
        />
      ) : (
        <div className="absolute top-1/2 left-[36%] z-10 flex size-36 -translate-y-1/2 -rotate-3 items-center justify-center rounded-2xl border-4 border-white bg-muted text-[10px] text-muted-foreground shadow-xl">
          ছবি
        </div>
      )}
      {rest.map((img, i) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={`${img.url}-${i}`}
          src={img.url}
          alt=""
          className={cn(
            "absolute z-10 size-20 rounded-xl border-4 border-white object-cover shadow-lg",
            i === 0 ? "top-2 left-2 -rotate-6" : "right-2 bottom-3 rotate-6"
          )}
        />
      ))}
    </div>
  );
}

const TITLE_SIZE: Record<PreviewDevice, string> = {
  mobile: "text-xl",
  tablet: "text-3xl",
  desktop: "text-4xl",
};
const SUB_SIZE: Record<PreviewDevice, string> = {
  mobile: "text-xs",
  tablet: "text-sm",
  desktop: "text-base",
};

// হোমপেজের হিরো স্লাইডারের সাথে একই উচ্চতা (ফোন/ট্যাব/ডেস্কটপ)
const BANNER_HEIGHT: Record<PreviewDevice, string> = {
  mobile: "h-[16rem]",
  tablet: "h-[21rem]",
  desktop: "h-[24rem]",
};

/** ডিফল্ট (ব্যানার নয়) স্লাইড — হোমপেজে ঠিক যেমন দেখায় */
function BuiltinSlide({
  index,
  device,
  collage,
}: {
  index: number;
  device: PreviewDevice;
  collage: CollageImage[];
}) {
  const slide = BUILTIN_SLIDES[index];
  return (
    <div className={cn("relative overflow-hidden rounded-2xl bg-[#f5f6f8]", BANNER_HEIGHT[device])}>
      <div aria-hidden className="pointer-events-none absolute -top-16 -right-16 size-56 rounded-full bg-brand/15" />
      <div aria-hidden className="pointer-events-none absolute -bottom-20 -left-10 size-56 rounded-full bg-navy/5" />
      <div
        className={cn(
          "relative grid h-full items-center gap-6 px-5 py-6 sm:px-8 sm:py-8",
          device !== "mobile" && "grid-cols-[1fr_auto]"
        )}
      >
        <div className="space-y-3">
          <p className={cn("leading-tight font-bold text-[#111827]", TITLE_SIZE[device])}>
            {slide.headline}
          </p>
          <p className={cn("max-w-md text-muted-foreground", SUB_SIZE[device])}>{slide.sub}</p>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="inline-flex h-9 items-center rounded-md bg-[#111827] px-4 text-sm font-medium text-white">
              {slide.cta}
            </span>
            {slide.secondary && (
              <span className="inline-flex h-9 items-center rounded-md border bg-white px-4 text-sm font-medium">
                {slide.secondary}
              </span>
            )}
          </div>
        </div>
        {device !== "mobile" && <Collage images={collage} />}
      </div>
    </div>
  );
}

/** ব্যানার স্লাইড — হোমপেজের হিরোতে ঠিক যেমন বসে */
function BannerSlide({
  image,
  title,
  subtitle,
  link,
  device,
  inactive,
  editable,
  onRemove,
  onImageClick,
  imageBusy,
}: {
  image: string;
  title: string;
  subtitle: string;
  link: string;
  device: PreviewDevice;
  inactive?: boolean;
  editable?: boolean;
  onRemove?: () => void;
  /** ক্লিক করলে পিসি থেকে ছবি বাছার ডায়ালগ খোলে */
  onImageClick?: () => void;
  imageBusy?: boolean;
}) {
  const img = image.trim();
  const hasText = !!(title.trim() || subtitle.trim() || link.trim());
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-2xl bg-[#f5f6f8]",
        BANNER_HEIGHT[device],
        editable && "border border-dashed border-primary/40"
      )}
    >
      {img && (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={img} alt="" className={cn("absolute inset-0 size-full", hasText ? "object-contain" : "object-cover")} />
          {hasText && <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/40 to-black/10" />}
        </>
      )}
      <div
        className={cn(
          "relative z-10 grid h-full items-center gap-4 px-5 py-6 sm:px-8 sm:py-8",
          img && device !== "mobile" && "grid-cols-[1fr_auto]"
        )}
      >
        <div className="space-y-3">
          {title.trim() && (
            <p
              className={cn(
                "leading-tight font-bold",
                TITLE_SIZE[device],
                img ? "text-white" : "text-[#111827]"
              )}
            >
              {title.trim()}
            </p>
          )}
          {subtitle.trim() && (
            <p className={cn(img ? "text-white/90" : "text-muted-foreground", SUB_SIZE[device])}>
              {subtitle}
            </p>
          )}
          {link.trim() && (
            <span className="inline-flex h-9 items-center rounded-md bg-brand px-4 text-sm font-medium text-[#111827]">
              এখনই শপিং করুন
            </span>
          )}
        </div>
        {!img &&
          (onImageClick ? (
            <button
              type="button"
              onClick={onImageClick}
              className={cn(
                "flex shrink-0 flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-primary/50 bg-white/70 font-medium text-primary transition-colors hover:bg-primary/5",
                device === "mobile" ? "h-20 w-full text-[10px]" : "h-32 w-44 text-[10px]"
              )}
            >
              <Upload className="size-5" />
              {imageBusy ? "আপলোড হচ্ছে..." : "পিসি থেকে ছবি বাছুন"}
            </button>
          ) : device !== "mobile" ? (
            <div className="flex h-32 w-44 shrink-0 flex-col items-center justify-center gap-1 rounded-xl border border-dashed bg-white/60 text-[10px] font-medium text-muted-foreground">
              <ImageIcon className="size-5" />
              ব্যানারের ছবি যোগ করুন
            </div>
          ) : null)}
      </div>
      {inactive && <InactiveBadge />}
      {img && onImageClick && (
        <button
          type="button"
          onClick={onImageClick}
          className="absolute right-2 bottom-2 z-20 inline-flex items-center gap-1 rounded-md bg-black/60 px-2 py-1 text-[10px] font-medium text-white hover:bg-black/80"
        >
          <Upload className="size-3" />
          {imageBusy ? "আপলোড হচ্ছে..." : "ছবি বদলান"}
        </button>
      )}
      {onRemove && <RemoveButton onRemove={onRemove} />}
    </div>
  );
}

/** স্ট্রিপ/প্রোমোর একটি ছবি কার্ড */
function ImageCard({
  image,
  height,
  inactive,
  editable,
  onRemove,
  onImageClick,
  imageBusy,
}: {
  image: string;
  height: string;
  inactive?: boolean;
  editable?: boolean;
  onRemove?: () => void;
  onImageClick?: () => void;
  imageBusy?: boolean;
}) {
  return (
    <div
      onClick={onImageClick}
      className={cn(
        "relative w-full overflow-hidden rounded-xl border bg-muted",
        height,
        editable && "border-dashed border-primary/40",
        onImageClick && "cursor-pointer"
      )}
    >
      <ImageOrPlaceholder
        image={image.trim()}
        label={onImageClick ? (imageBusy ? "আপলোড হচ্ছে..." : "পিসি থেকে ছবি বাছুন") : "ব্যানারের ছবি যোগ করুন"}
      />
      {inactive && <InactiveBadge />}
      {onRemove && <RemoveButton onRemove={onRemove} />}
    </div>
  );
}

/**
 * হোমপেজে ব্যানারগুলো যেভাবে বসে সেভাবেই দেখানো হয় —
 * ডিফল্ট হিরো স্লাইড + সাইটের ব্যানার + এই নতুন ব্যানার + আরও যোগ করা ব্যানার
 */
export function BannerPreview({
  values,
  others = [],
  extras = [],
  collageImages = [],
  onRemoveExtra,
  onPickExtraImage,
  uploadingExtraIndex = null,
  device = "desktop",
}: {
  values: BannerPreviewValues;
  others?: BannerPreviewItem[];
  /** "আরেকটা ব্যানার এড করুন" দিয়ে যোগ করা ব্যানারগুলোর লাইভ ভ্যালু */
  extras?: BannerPreviewValues[];
  collageImages?: CollageImage[];
  onRemoveExtra?: (index: number) => void;
  /** প্রিভিউতে ছবির জায়গায় ক্লিক করলে পিসি থেকে ছবি বাছার ডায়ালগ */
  onPickExtraImage?: (index: number) => void;
  uploadingExtraIndex?: number | null;
  device?: PreviewDevice;
}) {
  const isMobile = device === "mobile";
  const siblings = others.filter((b) => b.position === values.position && b.isActive);
  const heroSiblings = siblings;

  const totalHeroSlides = BUILTIN_SLIDES.length + heroSiblings.length + 1 + extras.length;

  // হোমপেজের মতো স্মুথ স্লাইডার — CSS ট্রান্সফর্মে বামে-ডানে গড়িয়ে যায়,
  // loop-এর জন্য প্রথম ও শেষ স্লাইডের ক্লোন রাখা হয় (pos: 0 = শেষের ক্লোন, 1..n = আসল, n+1 = প্রথমের ক্লোন)
  const [pos, setPos] = useState(BUILTIN_SLIDES.length + heroSiblings.length + 1);
  const [dragX, setDragX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [noAnim, setNoAnim] = useState(false);
  const [paused, setPaused] = useState(false);
  const dragStartX = useRef<number | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const logicalIndex =
    totalHeroSlides === 0 ? 0 : pos === 0 ? totalHeroSlides - 1 : pos === totalHeroSlides + 1 ? 0 : pos - 1;

  // ক্লোনে পৌঁছে গেলে টেরামে অ্যানিমেশন ছাড়াই আসল স্লাইডে লাফ দেয় (তাই লুপ নিরবচ্ছিন্ন লাগে)
  useEffect(() => {
    if (!noAnim) return;
    const id = requestAnimationFrame(() => setNoAnim(false));
    return () => cancelAnimationFrame(id);
  }, [noAnim]);

  const settleLoop = () => {
    if (pos === 0) {
      setNoAnim(true);
      setPos(totalHeroSlides);
    } else if (pos === totalHeroSlides + 1) {
      setNoAnim(true);
      setPos(1);
    }
  };

  // নতুন ব্যানার যোগ করলে সেই ব্যানারটাই দেখানো হয়
  const prevExtras = useRef(extras.length);
  useEffect(() => {
    if (extras.length > prevExtras.current) {
      setNoAnim(true);
      setPos(BUILTIN_SLIDES.length + heroSiblings.length + extras.length + 1);
    }
    prevExtras.current = extras.length;
  }, [extras.length, heroSiblings.length]);

  // স্লাইড সংখ্যা কমলে pos সীমার ভিতরে আনা
  useEffect(() => {
    if (pos > totalHeroSlides + 1) setPos(totalHeroSlides);
  }, [pos, totalHeroSlides]);

  // হোমপেজের মতো ৫ সেকেন্ড পর পর পরের স্লাইডে যায়; মাউস রাখলে থেমে যায়
  useEffect(() => {
    if (values.position !== "HERO" || paused || dragging || totalHeroSlides <= 1) return;
    const timer = setInterval(() => setPos((p) => Math.min(p + 1, totalHeroSlides + 1)), 5000);
    return () => clearInterval(timer);
  }, [values.position, paused, dragging, totalHeroSlides]);

  // মাউস দিয়ে ড্র্যাগ বা মোবাইলে আঙুল দিয়ে ধাক্কা — ছাড়লেই সামনের/পেছনের স্লাইডে গিয়ে বসে
  useEffect(() => {
    if (!dragging) return;
    const move = (e: PointerEvent) => {
      if (dragStartX.current !== null) setDragX(e.clientX - dragStartX.current);
    };
    const end = (e: PointerEvent) => {
      const start = dragStartX.current;
      dragStartX.current = null;
      setDragging(false);
      setPaused(false);
      setDragX(0);
      if (start === null) return;
      const dx = e.clientX - start;
      const containerWidth = containerRef.current?.getBoundingClientRect().width ?? containerRef.current?.clientWidth ?? 0;
      const threshold = containerWidth > 0 ? containerWidth / 2 : 40;
      if (Math.abs(dx) < threshold) return;
      if (dx < 0) setPos((p) => Math.min(p + 1, totalHeroSlides + 1));
      else setPos((p) => Math.max(p - 1, 0));
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
    };
  }, [dragging, totalHeroSlides]);

  if (values.position === "HERO") {
    const realSlides = [
      ...BUILTIN_SLIDES.map((_, i) => (
        <BuiltinSlide key={`builtin-${i}`} index={i} device={device} collage={collageImages} />
      )),
      ...heroSiblings.map((b) => (
        <BannerSlide
          key={b.id}
          image={b.imageUrl}
          title={b.title ?? ""}
          subtitle={b.subtitle ?? ""}
          link={b.linkUrl ?? ""}
          device={device}
        />
      )),
      <BannerSlide
        key="current"
        image={values.imageUrl}
        title={values.title}
        subtitle={values.subtitle}
        link={values.linkUrl}
        device={device}
        inactive={!values.isActive}
      />,
      ...extras.map((extra, i) => (
        <BannerSlide
          key={`extra-${i}`}
          image={extra.imageUrl}
          title={extra.title}
          subtitle={extra.subtitle}
          link={extra.linkUrl}
          device={device}
          editable
          onRemove={onRemoveExtra ? () => onRemoveExtra(i) : undefined}
          onImageClick={onPickExtraImage ? () => onPickExtraImage(i) : undefined}
          imageBusy={uploadingExtraIndex === i}
        />
      )),
    ];
    // loop স্মুথ রাখতে প্রথম ও শেষ স্লাইডের ক্লোন
    const loopSlides = [realSlides[realSlides.length - 1], ...realSlides, realSlides[0]];

    return (
      <div onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
        <div
          ref={containerRef}
          className={cn("overflow-hidden select-none", dragging ? "cursor-grabbing" : "cursor-grab")}
          onPointerDown={(e) => {
            dragStartX.current = e.clientX;
            setDragging(true);
            setPaused(true);
          }}
        >
          <div
            className="flex"
            style={{
              transform: `translateX(calc(${-pos * 100}% + ${dragX}px))`,
              transition: dragging || noAnim ? "none" : "transform 550ms cubic-bezier(0.22, 1, 0.36, 1)",
            }}
            onTransitionEnd={settleLoop}
          >
            {loopSlides.map((slide, i) => (
              <div key={i} className="min-w-0 flex-[0_0_100%]">
                {slide}
              </div>
            ))}
          </div>
        </div>

        <div className="mt-3 flex items-center justify-center gap-2">
          {Array.from({ length: totalHeroSlides }).map((_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => {
                setNoAnim(false);
                setPos(i + 1);
              }}
              aria-label={`স্লাইড ${i + 1}`}
              aria-current={i === logicalIndex}
              className={cn(
                "h-2 cursor-pointer rounded-full transition-all duration-300",
                i === logicalIndex ? "w-6 bg-primary" : "w-2 bg-border hover:bg-muted-foreground/40"
              )}
            />
          ))}
        </div>
      </div>
    );
  }

  if (values.position === "STRIP") {
    const height = isMobile ? "h-24" : "h-32";
    return (
      <div className="space-y-3">
        <ImageCard image={values.imageUrl} height={height} inactive={!values.isActive} />
        {siblings.map((b) => (
          <ImageCard key={b.id} image={b.imageUrl} height={height} />
        ))}
        {extras.map((extra, i) => (
          <ImageCard
            key={`extra-${i}`}
            image={extra.imageUrl}
            height={height}
            editable
            onRemove={onRemoveExtra ? () => onRemoveExtra(i) : undefined}
            onImageClick={onPickExtraImage ? () => onPickExtraImage(i) : undefined}
            imageBusy={uploadingExtraIndex === i}
          />
        ))}
      </div>
    );
  }

  // PROMO — একাধিক হলে সাইটে দুই কলামে বসে
  const height = isMobile ? "h-40" : "h-48";
  const many = siblings.length + extras.length > 0;
  return (
    <div className={cn("grid gap-4", many && !isMobile && "grid-cols-2")}>
      <div>
        <ImageCard image={values.imageUrl} height={height} inactive={!values.isActive} />
        <p className="mt-1 truncate text-[10px] text-muted-foreground">
          {values.title.trim() || "এই ব্যানার"}
        </p>
      </div>
      {siblings.map((b) => (
        <div key={b.id}>
          <ImageCard image={b.imageUrl} height={height} />
          <p className="mt-1 truncate text-[10px] text-muted-foreground">
            {b.title ?? "সাইটের ব্যানার"}
          </p>
        </div>
      ))}
      {extras.map((extra, i) => (
        <div key={`extra-${i}`}>
          <ImageCard
            image={extra.imageUrl}
            height={height}
            editable
            onRemove={onRemoveExtra ? () => onRemoveExtra(i) : undefined}
            onImageClick={onPickExtraImage ? () => onPickExtraImage(i) : undefined}
            imageBusy={uploadingExtraIndex === i}
          />
          <p className="mt-1 truncate text-[10px] text-muted-foreground">
            {extra.title.trim() || `নতুন ব্যানার ${i + 1}`}
          </p>
        </div>
      ))}
    </div>
  );
}
