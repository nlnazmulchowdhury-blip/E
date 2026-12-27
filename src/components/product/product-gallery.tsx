"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Play } from "lucide-react";
import { cn } from "@/lib/utils";

const TRANSITION_MS = 300;

type GalleryMedia = { id: string; url: string; alt?: string | null; type: "image" | "video" };

// YouTube লিংক হলে সরাসরি চালানো যায় না — embed লিংকে বদলাই
function youtubeEmbedUrl(url: string): string | null {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, "");
    let id = "";
    if (host === "youtu.be") id = u.pathname.slice(1).split("/")[0];
    else if (host === "youtube.com" || host === "m.youtube.com" || host === "youtube-nocookie.com")
      id = u.searchParams.get("v") ?? u.pathname.split("/")[2] ?? "";
    return id ? `https://www.youtube.com/embed/${id}` : null;
  } catch {
    return null;
  }
}

export function ProductGallery({
  images,
  title,
  videoUrl,
}: {
  images: { id: string; url: string; alt?: string | null }[];
  title: string;
  videoUrl?: string | null;
}) {
  // ভিডিও থাকলে সেটি সবার প্রথমে দেখাই
  const base: GalleryMedia[] = [
    ...(videoUrl ? [{ id: "video", url: videoUrl, alt: title, type: "video" as const }] : []),
    ...images.map((img) => ({ ...img, type: "image" as const })),
  ];
  const media: GalleryMedia[] =
    base.length > 0 ? base : [{ id: "placeholder", url: "/placeholder.svg", alt: title, type: "image" }];
  const count = media.length;
  const loop = count > 1;

  const [active, setActive] = useState(0);
  // Strip position: with loop we render [last, ...images, first], so real index i sits at i + 1.
  const [pos, setPos] = useState(loop ? 1 : 0);
  const [dragOffset, setDragOffset] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [instant, setInstant] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const startX = useRef<number | null>(null);
  const pointerActive = useRef(false);
  const deltaX = useRef(0);
  const snapTimer = useRef<number | null>(null);
  const instantTimer = useRef<number | null>(null);

  const clearTimers = () => {
    if (snapTimer.current) {
      window.clearTimeout(snapTimer.current);
      snapTimer.current = null;
    }
    if (instantTimer.current) {
      window.clearTimeout(instantTimer.current);
      instantTimer.current = null;
    }
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => clearTimers, []);

  const goTo = (target: number) => {
    if (!loop) return;
    let nextPos = target;
    if (nextPos < 0) nextPos = count;
    if (nextPos > count + 1) nextPos = 1;

    clearTimers();
    setDragging(false);
    setDragOffset(0);
    setInstant(false);
    setPos(nextPos);
    setActive(((nextPos - 1) % count + count) % count);

    // Landed on a clone: silently jump to the identical real slide.
    if (nextPos === 0 || nextPos === count + 1) {
      snapTimer.current = window.setTimeout(() => {
        snapTimer.current = null;
        setInstant(true);
        setPos(nextPos === 0 ? count : 1);
        instantTimer.current = window.setTimeout(() => {
          instantTimer.current = null;
          setInstant(false);
        }, 50);
      }, TRANSITION_MS);
    }
  };

  // কালার/সাইজ বাছাই করলে সেই অপশনের ছবিটি দেখাই
  useEffect(() => {
    function onSelect(event: Event) {
      const url = (event as CustomEvent<{ url?: string }>).detail?.url;
      if (!url) return;
      const index = media.findIndex((m) => m.type === "image" && m.url === url);
      if (index >= 0) goTo(index + 1);
    }
    window.addEventListener("product-image-select", onSelect);
    return () => window.removeEventListener("product-image-select", onSelect);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [images, videoUrl]);

  const prev = () => goTo(pos - 1);
  const next = () => goTo(pos + 1);

  const beginDrag = (clientX: number) => {
    // ভিডিও চলাকালীন সোয়াইপ বন্ধ — যাতে ভিডিওর কন্ট্রোল কাজ করে
    if (!loop || media[active]?.type === "video") return;
    startX.current = clientX;
    deltaX.current = 0;
    pointerActive.current = true;
    setDragging(true);
    setDragOffset(0);
  };

  const moveDrag = (clientX: number) => {
    if (!pointerActive.current || startX.current === null) return;
    deltaX.current = clientX - startX.current;
    setDragOffset(deltaX.current);
  };

  const endDrag = () => {
    if (!pointerActive.current || startX.current === null) return;
    const delta = deltaX.current;
    const width = containerRef.current?.clientWidth ?? 1;
    const threshold = Math.max(24, width * 0.12);

    pointerActive.current = false;
    startX.current = null;
    deltaX.current = 0;

    if (delta < -threshold) goTo(pos + 1);
    else if (delta > threshold) goTo(pos - 1);
    else {
      setDragging(false);
      setDragOffset(0);
    }
  };

  const onTouchStart = (e: React.TouchEvent) => beginDrag(e.touches[0].clientX);
  const onTouchMove = (e: React.TouchEvent) => moveDrag(e.touches[0].clientX);

  const onMouseDown = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest("button")) return;
    beginDrag(e.clientX);
  };

  const slides = loop ? [media[count - 1], ...media, media[0]] : media;

  return (
    <div className="flex flex-col gap-1 md:gap-2">
      <div className="relative min-w-0">
        <div
          ref={containerRef}
          className="group relative mx-auto w-[90%] overflow-hidden rounded-2xl border bg-white shadow-sm sm:w-full sm:max-w-[380px] md:max-w-[440px] lg:max-w-[540px] aspect-[5/4] [@media(min-height:680px)]:aspect-[271/286]"
          style={{
            touchAction: media[active]?.type === "video" ? "auto" : "pan-y",
            cursor: media[active]?.type === "video" ? "default" : dragging ? "grabbing" : "grab",
          }}
          onTouchStart={onTouchStart}
          onTouchMove={onTouchMove}
          onTouchEnd={endDrag}
          onTouchCancel={endDrag}
          onMouseDown={onMouseDown}
          onMouseMove={(e) => moveDrag(e.clientX)}
          onMouseUp={endDrag}
          onMouseLeave={endDrag}
        >
          <div
            className="flex h-full will-change-transform"
            style={{
              transform: `translate3d(calc(-${pos * 100}% + ${dragOffset}px), 0, 0)`,
              transition: dragging || instant ? "none" : `transform ${TRANSITION_MS}ms ease-out`,
            }}
          >
            {slides.map((item, i) => (
              <div key={`${item.id}-${i}`} className="relative h-full w-full shrink-0">
                {item.type === "video" ? (
                  youtubeEmbedUrl(item.url) ? (
                    <iframe
                      src={youtubeEmbedUrl(item.url) ?? undefined}
                      title={title}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                      className="size-full border-0 bg-black"
                    />
                  ) : (
                    <video
                      src={item.url}
                      controls
                      playsInline
                      preload="metadata"
                      className="size-full bg-black object-contain"
                    />
                  )
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.url}
                    alt={item.alt ?? title}
                    fetchPriority={i === (loop ? 1 : 0) ? "high" : "auto"}
                    decoding="async"
                    className="size-full object-cover"
                    draggable={false}
                  />
                )}
              </div>
            ))}
          </div>
          {count > 1 && (
            <>
              <button
                type="button"
                onClick={prev}
                aria-label="আগের ছবি"
                className="absolute left-1.5 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full bg-transparent text-foreground transition opacity-5 hover:opacity-100 hover:bg-black/10 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary md:size-9 z-10 md:group-hover:opacity-100"
              >
                <ChevronLeft className="size-4 md:size-5 text-foreground drop-shadow-sm" />
              </button>
              <button
                type="button"
                onClick={next}
                aria-label="পরের ছবি"
                className="absolute right-1.5 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full bg-transparent text-foreground transition opacity-5 hover:opacity-100 hover:bg-black/10 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary md:size-9 z-10 md:group-hover:opacity-100"
              >
                <ChevronRight className="size-4 md:size-5 text-foreground drop-shadow-sm" />
              </button>
            </>
          )}
        </div>
      </div>

      {count > 1 && (
        <div className="mx-auto flex w-[90%] shrink-0 flex-row flex-wrap justify-start gap-1.5 sm:w-full sm:max-w-[380px] md:max-w-[440px] lg:max-w-[540px] md:gap-2">
          {media.map((item, i) => (
            <button
              key={item.id}
              type="button"
              onClick={() => goTo(i + 1)}
              aria-label={item.type === "video" ? "ভিডিও" : `ছবি ${i + 1}`}
              className={cn(
                "relative shrink-0 overflow-hidden rounded-lg border-2 bg-muted transition-colors size-11 sm:size-14 md:size-16 lg:size-20",
                i === active ? "border-primary" : "border-muted-foreground/25 hover:border-muted-foreground/50"
              )}
            >
              {item.type === "video" ? (
                <span className="flex size-full items-center justify-center bg-black text-white">
                  <Play className="size-5 fill-current md:size-6" strokeWidth={1.8} />
                </span>
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={item.url}
                  alt={item.alt ?? title}
                  loading="lazy"
                  decoding="async"
                  className="size-full object-cover"
                />
              )}
              {i === active && (
                <span className="absolute inset-0 m-auto flex size-5 items-center justify-center rounded-full bg-white text-primary shadow-sm md:size-6">
                  <Check className="size-3.5 md:size-4" strokeWidth={3} />
                </span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
