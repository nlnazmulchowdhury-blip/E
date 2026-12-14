"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

const TRANSITION_MS = 300;

export function ProductGallery({
  images,
  title,
}: {
  images: { id: string; url: string; alt?: string | null }[];
  title: string;
}) {
  const count = images.length;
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

  // কালার/সাইজ বাছাই করলে সেই অপশনের ছবিটি দেখাই
  useEffect(() => {
    function onSelect(event: Event) {
      const url = (event as CustomEvent<{ url?: string }>).detail?.url;
      if (!url) return;
      const index = images.findIndex((img) => img.url === url);
      if (index >= 0) goTo(index + 1);
    }
    window.addEventListener("product-image-select", onSelect);
    return () => window.removeEventListener("product-image-select", onSelect);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [images]);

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

  const prev = () => goTo(pos - 1);
  const next = () => goTo(pos + 1);

  const beginDrag = (clientX: number) => {
    if (!loop) return;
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

  const base = count > 0 ? images : [{ id: "placeholder", url: "/placeholder.svg", alt: title }];
  const slides = loop ? [base[count - 1], ...base, base[0]] : base;

  return (
    <div className="flex flex-col gap-1 md:gap-2">
      <div className="relative min-w-0">
        <div
          ref={containerRef}
          className="group relative mx-auto w-[90%] overflow-hidden rounded-2xl border bg-white shadow-sm sm:w-full sm:max-w-[380px] md:max-w-[440px] lg:max-w-[540px] aspect-[5/4] [@media(min-height:680px)]:aspect-[271/286]"
          style={{ touchAction: "pan-y", cursor: dragging ? "grabbing" : "grab" }}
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
            {slides.map((img, i) => (
              <div key={`${img.id}-${i}`} className="relative h-full w-full shrink-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={img.url}
                  alt={img.alt ?? title}
                  fetchPriority={i === (loop ? 1 : 0) ? "high" : "auto"}
                  decoding="async"
                  className="size-full object-cover"
                  draggable={false}
                />
              </div>
            ))}
          </div>
          {count > 1 && (
            <>
              <button
                type="button"
                onClick={prev}
                aria-label="আগের ছবি"
                className="absolute left-1.5 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full bg-transparent text-gray-800 transition opacity-5 hover:opacity-100 hover:bg-black/10 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary md:size-9 z-10 md:group-hover:opacity-100"
              >
                <ChevronLeft className="size-4 md:size-5 text-gray-800 drop-shadow-sm" />
              </button>
              <button
                type="button"
                onClick={next}
                aria-label="পরের ছবি"
                className="absolute right-1.5 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full bg-transparent text-gray-800 transition opacity-5 hover:opacity-100 hover:bg-black/10 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary md:size-9 z-10 md:group-hover:opacity-100"
              >
                <ChevronRight className="size-4 md:size-5 text-gray-800 drop-shadow-sm" />
              </button>
            </>
          )}
        </div>
      </div>

      {count > 1 && (
        <div className="mx-auto flex w-[90%] shrink-0 flex-row flex-wrap justify-start gap-1.5 sm:w-full sm:max-w-[380px] md:max-w-[440px] lg:max-w-[540px] md:gap-2">
          {images.map((img, i) => (
            <button
              key={img.id}
              type="button"
              onClick={() => goTo(i + 1)}
              aria-label={`ছবি ${i + 1}`}
              className={cn(
                "relative shrink-0 overflow-hidden rounded-lg border-2 bg-muted transition-colors size-11 sm:size-14 md:size-16 lg:size-20",
                i === active ? "border-primary" : "border-muted-foreground/25 hover:border-muted-foreground/50"
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={img.url}
                alt={img.alt ?? title}
                loading="lazy"
                decoding="async"
                className="size-full object-cover"
              />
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
