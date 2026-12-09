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

export function HeroSlider({ images, banners, device, intervalSeconds = 5 }: { images: SlideImage[]; banners: BannerSlide[]; device?: "desktop" | "tablet" | "mobile"; /** অটোপ্লের বিরতি (সেকেন্ড) — অ্যাডমিন থেকে সেট করা যায় */ intervalSeconds?: number }) {
  const t = useTranslations("HeroSlider");
  const slideInterval = Math.min(60, Math.max(2, Math.round(intervalSeconds || 5))) * 1000;

  const slides: Slide[] = [
    ...banners.map((b) => ({
      headline: b.title ?? "",
      sub: b.subtitle ?? "",
      // লিংক/প্রোডাক্ট থাকলে ব্যানারের উপরে কোনো বাটন বসবে না — পুরো ব্যানারটাই ক্লিকযোগ্য
      cta: null,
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
  // মাউস ব্যানারের উপরে থাকা পর্যন্ত অটোপ্লে বন্ধ
  const [hovered, setHovered] = useState(false);
  const [animating, setAnimating] = useState(false);
  const animTimer = useRef<number | null>(null);
  const dragStartX = useRef<number | null>(null);
  const dragActive = useRef(false);
  const suppressClick = useRef(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const logicalIndex = total === 0 ? 0 : pos === 0 ? total - 1 : pos === total + 1 ? 0 : pos - 1;

  // ০ ও total+1 হলো ক্লোনের জায়গা — এগুলো আসলে শেষ ও প্রথম স্লাইড।
  // দ্রুত বারবার টানলে ক্লোনের অবস্থান থেকে গোণা হলে স্লাইডার একই ব্যানারেই ফিরে আসে
  const resolvePos = (p: number) => (p === 0 ? total : p === total + 1 ? 1 : p);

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

  // ক্লোন স্লাইডে (০ বা total+1) পৌঁছালে অ্যানিমেশন শেষে আসল স্লাইডে লাফ দেওয়া হয়।
  // transitionend-এর ভরসায় না রেখে টাইমার ব্যবহার — ট্রানজিশন কেটে গেলেও আটকে যায় না
  useEffect(() => {
    if (dragging) return;
    if (pos !== 0 && pos !== total + 1) return;
    const id = window.setTimeout(() => {
      setNoAnim(true);
      setPos(pos === 0 ? total : 1);
    }, 570);
    return () => window.clearTimeout(id);
  }, [pos, dragging, total]);

  useEffect(() => {
    if (hovered || dragging || animating || total <= 1) return;
    const timer = setInterval(() => setPos((p) => Math.min(p + 1, total + 1)), slideInterval);
    return () => clearInterval(timer);
  }, [hovered, dragging, animating, total, slideInterval]);

  useEffect(() => {
    if (!dragging) return;
    const DRAG_START = 24;
    const move = (e: PointerEvent) => {
      if (dragStartX.current === null) return;
      const dx = e.clientX - dragStartX.current;
      // minimum ২৪px না সরলে ড্র্যাগ শুরুই হবে না — ক্লিক/হালকা টানলে ব্যানার নড়বে না
      if (!dragActive.current) {
        if (Math.abs(dx) < DRAG_START) return;
        dragActive.current = true;
      }
      // এক স্লাইডের বেশি টানলে খালি জায়গা দেখায় না
      const width = containerRef.current?.getBoundingClientRect().width ?? 0;
      const limited = width > 0 ? Math.max(-width, Math.min(width, dx)) : dx;
      setDragX(limited - Math.sign(limited) * DRAG_START);
    };
    const end = (e: PointerEvent) => {
      const start = dragStartX.current;
      dragStartX.current = null;
      const activated = dragActive.current;
      dragActive.current = false;
      if (start === null) {
        setDragging(false);
        setDragX(0);
        return;
      }
      const dx = e.clientX - start;
      const containerWidth = containerRef.current?.getBoundingClientRect().width ?? containerRef.current?.clientWidth ?? 0;
      const threshold = containerWidth > 0 ? Math.max(60, containerWidth * 0.15) : 60;
      const shouldChange = activated && Math.abs(dx) >= threshold;
      if (activated) suppressClick.current = true;
      // update position BEFORE releasing dragging state, so React batches correctly
      if (shouldChange) {
        if (dx < 0) setPos((p) => Math.min(resolvePos(p) + 1, total + 1));
        else setPos((p) => Math.max(resolvePos(p) - 1, 0));
      }
      setDragX(0);
      setDragging(false);
    };
    // pointercancel মানে ব্রাউজারই gesture নিয়ে নিয়েছে — স্লাইড বদলাবে না
    const cancel = () => {
      dragStartX.current = null;
      dragActive.current = false;
      setDragX(0);
      setDragging(false);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", cancel);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", cancel);
    };
  }, [dragging, total]);

  if (total === 0) return null;

  const loopSlides = [slides[slides.length - 1], ...slides, slides[0]];

  return (
    <section className="border-b bg-white" onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}>
      <div className="mx-auto max-w-7xl px-4 py-4 md:py-6">
        <div
                    ref={containerRef}
          className={cn("group relative touch-pan-y overflow-hidden select-none", dragging ? "cursor-grabbing" : "cursor-pointer")}
          onDragStart={(e) => e.preventDefault()}
          onClickCapture={(e) => {
            // সত্যিকারের ড্র্যাগের পরে লিংক ক্লিক আটকাও, নইলে সোয়াইপে নেভিগেট হয়ে যায়
            if (suppressClick.current) {
              suppressClick.current = false;
              e.preventDefault();
              e.stopPropagation();
            }
          }}
          onPointerDown={(e) => {
            if ((e.target as HTMLElement).closest("button")) return;
            // ক্লোন স্লাইডে থাকা অবস্থায় টান শুরু হলে আগে আসল স্লাইডে বসে যাই (দেখতে একই লাগে)
            if (pos === 0 || pos === total + 1) {
              setNoAnim(true);
              setPos(resolvePos(pos));
            }
            suppressClick.current = false;
            dragStartX.current = e.clientX;
            dragActive.current = false;
            setDragging(true);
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
              setPos((p) => Math.max(resolvePos(p) - 1, 0));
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
              setPos((p) => Math.min(resolvePos(p) + 1, total + 1));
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
          >
            {loopSlides.map((slide, i) => {
              const slideIndex = i - 1;
              const Heading = slideIndex === 0 ? "h1" : "h2";
              if (slide.image) {
                const hasText = !!(slide.headline || slide.sub || slide.cta);
                // ছবির নিজের অনুপাতেই বক্সটা বড়-ছোট হয় — কেটে যায় না, দুই পাশে খালি জায়গাও থাকে না
                const banner = (
                  <div className="relative overflow-hidden rounded-2xl bg-[#f5f6f8]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={slide.image.url}
                      alt={slide.image.alt}
                      draggable={false}
                      loading={i === 1 ? "eager" : "lazy"}
                      fetchPriority={i === 1 ? "high" : undefined}
                      decoding="async"
                      className="block h-auto w-full object-contain"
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
