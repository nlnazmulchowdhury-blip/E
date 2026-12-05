"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { ShoppingBag, Zap, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type SlideImage = { url: string; title: string };

export type BannerSlide = {
  id: string;
  title: string | null;
  subtitle: string | null;
  imageUrl: string;
  linkUrl: string | null;
};

const SLIDE_INTERVAL = 5000;

function Highlight({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-block -rotate-1 rounded-xl bg-brand px-3 pb-1 pt-0.5 text-[#111827]">
      {children}
    </span>
  );
}

function Collage({ images }: { images: SlideImage[] }) {
  const main = images[0];
  const rest = images.slice(1, 3);
  return (
    <div className="relative hidden h-56 w-80 shrink-0 md:block lg:h-72 lg:w-[26rem]">
      <div
        aria-hidden
        className="absolute right-0 top-1/2 size-56 -translate-y-1/2 rounded-full bg-brand/25 blur-2xl lg:size-64"
      />
      <div
        aria-hidden
        className="absolute bottom-1 left-1/2 h-6 w-56 -translate-x-1/2 rounded-[50%] bg-black/15 blur-[2px]"
      />
      <div
        aria-hidden
        className="absolute -left-1 top-4 size-16 rounded-full border-4 border-brand/40"
      />
      <div
        aria-hidden
        className="absolute bottom-7 right-10 flex size-10 rotate-12 items-center justify-center rounded-lg bg-brand shadow-md"
      >
        <Zap className="size-5 text-[#111827]" />
      </div>
      {main && (
        <img
          src={main.url}
          alt={main.title}
          loading="lazy"
          decoding="async"
          className="absolute left-[38%] top-1/2 z-10 size-40 -translate-y-1/2 -rotate-3 rounded-2xl border-4 border-white object-cover shadow-xl lg:size-52"
        />
      )}
      {rest.map(
        (img, i) =>
          img && (
            <img
              key={`${img.url}-${i}`}
              src={img.url}
              alt={img.title}
              loading="lazy"
              decoding="async"
              className={cn(
                "absolute z-10 rounded-xl border-4 border-white object-cover shadow-lg",
                i === 0
                  ? "left-4 top-2 size-20 -rotate-6 lg:size-24"
                  : "bottom-3 right-3 size-20 rotate-6 lg:size-24"
              )}
            />
          )
      )}
    </div>
  );
}

type Slide = {
  headline: React.ReactNode;
  sub: string;
  cta: React.ReactNode | null;
  secondary: React.ReactNode | null;
  image?: { url: string; alt: string };
  href?: string;
};

export function HeroSlider({ images, banners, device }: { images: SlideImage[]; banners: BannerSlide[]; device?: "desktop" | "tablet" | "mobile" }) {
  const t = useTranslations("HeroSlider");

  const slides: Slide[] = [
    {
      headline: t.rich("slide1Headline", {
        br: () => <br className="hidden md:block" />,
        hl: (chunks) => <Highlight>{chunks}</Highlight>,
      }),
      sub: t("slide1Sub"),
      cta: (
        <Button asChild size="lg" className="bg-[#111827] text-white hover:bg-[#111827]/90">
          <Link href="/categories">
            <ShoppingBag className="size-4" />
            {t("startShopping")}
          </Link>
        </Button>
      ),
      secondary: (
        <Button asChild size="lg" variant="outline" className="bg-white hover:bg-white/80">
          <Link href="/search?q=">{t("allProducts")}</Link>
        </Button>
      ),
    },
    {
      headline: t.rich("slide2Headline", {
        br: () => <br className="hidden md:block" />,
        hl: (chunks) => <Highlight>{chunks}</Highlight>,
      }),
      sub: t("slide2Sub"),
      cta: (
        <Button asChild size="lg" className="bg-[#111827] text-white hover:bg-[#111827]/90">
          <Link href="/categories">{t("shopNow")}</Link>
        </Button>
      ),
      secondary: null,
    },
    {
      headline: t.rich("slide3Headline", {
        br: () => <br className="hidden md:block" />,
        hl: (chunks) => <Highlight>{chunks}</Highlight>,
      }),
      sub: t("slide3Sub"),
      cta: (
        <Button asChild size="lg" className="bg-[#111827] text-white hover:bg-[#111827]/90">
          <Link href="/checkout">{t("orderNow")}</Link>
        </Button>
      ),
      secondary: null,
    },
    ...banners.map((b) => ({
      headline: b.title ?? "",
      sub: b.subtitle ?? "",
      cta: b.linkUrl ? (
        <span className="inline-flex h-9 items-center rounded-md bg-brand px-4 text-sm font-medium text-[#111827]">
          {t("shopNow")}
        </span>
      ) : null,
      secondary: null,
      image: { url: b.imageUrl, alt: b.title ?? "" },
      href: b.linkUrl ?? undefined,
    })),
  ];

  const total = slides.length;

  // smooth slider state
  const [pos, setPos] = useState(1);
  const [dragX, setDragX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [noAnim, setNoAnim] = useState(false);
  const [paused, setPaused] = useState(false);
  const [animating, setAnimating] = useState(false);
  const animTimer = useRef<number | null>(null);
  const dragStartX = useRef<number | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const logicalIndex = total === 0 ? 0 : pos === 0 ? total - 1 : pos === total + 1 ? 0 : pos - 1;

  useEffect(() => {
    if (!noAnim) return;
    const id = requestAnimationFrame(() => setNoAnim(false));
    return () => cancelAnimationFrame(id);
  }, [noAnim]);

  useEffect(() => {
    return () => {
      if (animTimer.current) window.clearTimeout(animTimer.current);
    };
  }, []);

  const settleLoop = () => {
    if (pos === 0) {
      setNoAnim(true);
      setPos(total);
    } else if (pos === total + 1) {
      setNoAnim(true);
      setPos(1);
    }
  };

  useEffect(() => {
    if (paused || dragging || animating || total <= 1) return;
    const timer = setInterval(() => setPos((p) => Math.min(p + 1, total + 1)), SLIDE_INTERVAL);
    return () => clearInterval(timer);
  }, [paused, dragging, animating, total]);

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
      if (dx < 0) setPos((p) => Math.min(p + 1, total + 1));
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
  }, [dragging, total]);

  if (total === 0) return null;

  const loopSlides = [slides[slides.length - 1], ...slides, slides[0]];

  return (
    <section className="border-b bg-white" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      <div className="mx-auto max-w-7xl px-4 py-4 md:py-6">
        <div
                    ref={containerRef}
          className={cn("group relative overflow-hidden select-none", dragging ? "cursor-grabbing" : "cursor-grab")}
          onPointerDown={(e) => {
            if ((e.target as HTMLElement).closest("button")) return;
            dragStartX.current = e.clientX;
            setDragging(true);
            setPaused(true);
          }}
        >
          {/* Left / Right navigation arrows */}
          <button
            type="button"
            aria-label="Previous slide"
            onClick={() => {
              if (animating || total <= 1) return;
              setAnimating(true);
              if (animTimer.current) window.clearTimeout(animTimer.current);
              setNoAnim(false);
              setPos((p) => Math.max(p - 1, 0));
              animTimer.current = window.setTimeout(() => {
                setAnimating(false);
                animTimer.current = null;
              }, 600);
            }}
            className="absolute left-0 top-1/2 z-20 flex size-8 -translate-y-1/2 items-center justify-center rounded-full bg-transparent text-gray-800 transition opacity-5 hover:opacity-100 hover:bg-black/10 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary md:left-3 md:size-9 md:group-hover:opacity-100"
          >
            <ChevronLeft className="size-4 md:size-5 text-gray-800 drop-shadow-sm" />
          </button>
          <button
            type="button"
            aria-label="Next slide"
            onClick={() => {
              if (animating || total <= 1) return;
              setAnimating(true);
              if (animTimer.current) window.clearTimeout(animTimer.current);
              setNoAnim(false);
              setPos((p) => Math.min(p + 1, total + 1));
              animTimer.current = window.setTimeout(() => {
                setAnimating(false);
                animTimer.current = null;
              }, 600);
            }}
            className="absolute right-0 top-1/2 z-20 flex size-8 -translate-y-1/2 items-center justify-center rounded-full bg-transparent text-gray-800 transition opacity-5 hover:opacity-100 hover:bg-black/10 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary md:right-3 md:size-9 md:group-hover:opacity-100"
          >
            <ChevronRight className="size-4 md:size-5 text-gray-800 drop-shadow-sm" />
          </button>
          <div
            className="flex items-start"
            style={{
              transform: `translateX(calc(${-pos * 100}% + ${dragX}px))`,
              transition: dragging || noAnim ? "none" : "transform 550ms cubic-bezier(0.22, 1, 0.36, 1)",
            }}
            onTransitionEnd={settleLoop}
          >
            {loopSlides.map((slide, i) => {
              const slideIndex = i - 1;
              const Heading = slideIndex === 0 ? "h1" : "h2";
              if (slide.image) {
                const hasText = !!(slide.headline || slide.sub || slide.cta);
                const banner = (
                  <div className="relative overflow-hidden rounded-2xl bg-[#f5f6f8] h-auto md:h-[21rem] lg:h-[24rem]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={slide.image.url}
                      alt={slide.image.alt}
                      loading={i === 1 ? "eager" : "lazy"}
                      fetchPriority={i === 1 ? "high" : undefined}
                      decoding="async"
                      className={cn(
                        "block w-full h-auto object-contain md:absolute md:inset-0 md:h-full md:w-full",
                        hasText ? "md:object-contain" : "md:object-cover"
                      )}
                    />
                    {hasText && (
                      <>
                        <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/40 to-black/10" />
                        <div className={cn("absolute inset-0 z-10 grid items-center px-6 py-8", device === "tablet" ? "px-10 py-10" : device === "desktop" ? "px-10 py-10" : "md:px-10 md:py-10")}>
                          <div className="max-w-xl space-y-4 md:space-y-5">
                            {slide.headline ? (
                              <Heading className={cn("font-bold leading-tight text-white", device === "mobile" ? "text-2xl" : device === "tablet" ? "text-4xl" : device === "desktop" ? "text-5xl" : "text-2xl md:text-4xl lg:text-5xl")}>
                                {slide.headline}
                              </Heading>
                            ) : null}
                            {slide.sub ? (
                              <p className={cn("text-white/90", device === "mobile" ? "text-sm" : device === "tablet" ? "text-base" : device === "desktop" ? "text-lg" : "text-sm md:text-base lg:text-lg")}>{slide.sub}</p>
                            ) : null}
                            {slide.cta ? (
                              <div className="flex flex-wrap items-center gap-3 pt-1">{slide.cta}</div>
                            ) : null}
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                );
                return (
                  <div key={i} className="min-w-0 flex-[0_0_100%]">
                    {slide.href ? (
                      <Link href={slide.href} className="block">
                        {banner}
                      </Link>
                    ) : (
                      banner
                    )}
                  </div>
                );
              }
              return (
                <div key={i} className="min-w-0 flex-[0_0_100%]">
                  <div className={cn("relative overflow-hidden rounded-2xl bg-[#f5f6f8]", device === "mobile" ? "h-auto" : device === "tablet" ? "h-[21rem]" : device === "desktop" ? "h-[24rem]" : "h-auto md:h-[21rem] lg:h-[24rem]")}>
                    <div
                      aria-hidden
                      className="pointer-events-none absolute -right-16 -top-16 size-56 rounded-full bg-brand/15"
                    />
                    <div
                      aria-hidden
                      className="pointer-events-none absolute -bottom-20 -left-10 size-56 rounded-full bg-navy/5"
                    />
                    <div className={cn("relative grid items-center gap-6 px-6 py-8", device === "mobile" ? "h-auto" : device === "tablet" ? "h-[21rem] grid-cols-2 gap-2 px-10 py-10" : device === "desktop" ? "h-[24rem] grid-cols-2 gap-2 px-10 py-10" : "h-auto md:h-[21rem] md:grid-cols-2 md:gap-2 md:px-10 md:py-10 lg:h-[24rem]")}>
                      <div className="space-y-4 md:space-y-5">
                        <Heading className={cn("font-bold leading-tight text-[#111827]", device === "mobile" ? "text-2xl" : device === "tablet" ? "text-4xl" : device === "desktop" ? "text-5xl" : "text-2xl md:text-4xl lg:text-5xl")}>
                          {slide.headline}
                        </Heading>
                        <p className={cn("max-w-xl text-muted-foreground", device === "mobile" ? "text-sm" : device === "tablet" ? "text-base" : device === "desktop" ? "text-lg" : "text-sm md:text-base lg:text-lg")}>
                          {slide.sub}
                        </p>
                        <div className="flex flex-wrap items-center gap-3 pt-1">
                          {slide.cta}
                          {slide.secondary}
                        </div>
                      </div>
                      {device !== "mobile" && <Collage
                        images={
                          images.length > 0
                            ? Array.from({ length: 3 }, (_, k) =>
                                images[
                                  (Math.max(1, Math.floor(images.length / 3)) * slideIndex + k) % images.length
                                ]
                              )
                            : []
                        }
                      />
                      }
                    </div>
                  </div>
                </div>
              );
            })}
                    </div>
        </div>
        <div className="mt-4 flex justify-center gap-2">
          {slides.map((_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => {
                if (animating) return;
                setNoAnim(false);
                setPos(i + 1);
              }}
              aria-label={t("slideLabel", { n: i + 1 })}
              className={cn(
                "h-2 cursor-pointer rounded-full transition-all duration-300",
                i === logicalIndex ? "w-6 bg-primary" : "w-2 bg-border hover:bg-muted-foreground/40"
              )}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
