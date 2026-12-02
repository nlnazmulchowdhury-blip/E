"use client";

import { useState, useRef } from "react";
import { Check, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export function ProductGallery({
  images,
  title,
}: {
  images: { id: string; url: string; alt?: string | null }[];
  title: string;
}) {
  const [active, setActive] = useState(0);
  const [dragOffset, setDragOffset] = useState(0);
  const count = images.length;
  const current = images[active] ?? images[0];

  const containerRef = useRef<HTMLDivElement | null>(null);
  const touchStartX = useRef<number | null>(null);
  const touchDeltaX = useRef<number>(0);
  const mouseStartX = useRef<number | null>(null);
  const mouseDeltaX = useRef<number>(0);
  const isDragging = useRef(false);

  const prev = () => setActive((a) => (a - 1 + count) % count);
  const next = () => setActive((a) => (a + 1) % count);

  const onTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
    touchDeltaX.current = 0;
    setDragOffset(0);
  };
  const onTouchMove = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    touchDeltaX.current = e.touches[0].clientX - touchStartX.current;
    setDragOffset(touchDeltaX.current);
  };
  const onTouchEnd = () => {
    if (touchStartX.current === null) return;
    const delta = touchDeltaX.current;
    const width = containerRef.current?.clientWidth ?? 1;
    const threshold = width * 0.15;
    if (delta < -threshold) next();
    else if (delta > threshold) prev();
    touchStartX.current = null;
    touchDeltaX.current = 0;
    setDragOffset(0);
  };

  const onMouseDown = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest("button")) return;
    mouseStartX.current = e.clientX;
    mouseDeltaX.current = 0;
    isDragging.current = true;
    setDragOffset(0);
  };
  const onMouseMove = (e: React.MouseEvent) => {
    if (!isDragging.current || mouseStartX.current === null) return;
    mouseDeltaX.current = e.clientX - mouseStartX.current;
    setDragOffset(mouseDeltaX.current);
  };
  const onMouseUp = () => {
    if (!isDragging.current) return;
    const delta = mouseDeltaX.current;
    const width = containerRef.current?.clientWidth ?? 1;
    const threshold = width * 0.15;
    if (delta < -threshold) next();
    else if (delta > threshold) prev();
    mouseStartX.current = null;
    mouseDeltaX.current = 0;
    isDragging.current = false;
    setDragOffset(0);
  };

  return (
    <div className="flex flex-col gap-2 md:gap-3">
      <div className="relative min-w-0 flex-1 overflow-hidden rounded-2xl bg-white">
        <div
          ref={containerRef}
          className="relative mx-auto w-[90%] overflow-hidden rounded-2xl border bg-white shadow-sm sm:w-full sm:max-w-[380px] md:max-w-[440px] lg:max-w-[540px] aspect-[5/4] [@media(min-height:680px)]:aspect-[271/286]"
          style={{ touchAction: "pan-y", cursor: "grab" }}
          onTouchStart={onTouchStart}
          onTouchMove={onTouchMove}
          onTouchEnd={onTouchEnd}
          onMouseDown={onMouseDown}
          onMouseMove={onMouseMove}
          onMouseUp={onMouseUp}
          onMouseLeave={onMouseUp}
        >
          <div
            className="flex h-full"
            style={{
              transform: `translateX(calc(-${active * 100}% + ${dragOffset}px))`,
              transition: dragOffset !== 0 ? "none" : "transform 300ms ease-out",
            }}
          >
            {(count > 0 ? images : [{ id: "placeholder", url: "/placeholder.svg", alt: title }]).map((img) => (
              <div key={img.id} className="relative w-full shrink-0 h-full">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={img.url}
                  alt={img.alt ?? title}
                  fetchPriority="high"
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
                className="absolute left-1.5 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center text-blue-500 drop-shadow-sm transition-colors hover:text-blue-700 md:size-9 z-10"
              >
                <ChevronLeft className="size-6 md:size-7" strokeWidth={2.5} />
              </button>
              <button
                type="button"
                onClick={next}
                aria-label="পরের ছবি"
                className="absolute right-1.5 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center text-blue-500 drop-shadow-sm transition-colors hover:text-blue-700 md:size-9 z-10"
              >
                <ChevronRight className="size-6 md:size-7" strokeWidth={2.5} />
              </button>
            </>
          )}
        </div>
      </div>

      {count > 1 && (
        <div className="flex shrink-0 flex-row flex-wrap gap-2 md:gap-3">
          {images.map((img, i) => (
            <button
              key={img.id}
              type="button"
              onClick={() => setActive(i)}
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
