"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

// গ্যালারি এই ইভেন্ট শুনে বাছাই করা কালার/সাইজের ছবি দেখায়
const IMAGE_EVENT = "product-image-select";

// প্রোডাক্ট ডিটেইল পেজে কালার ও সাইজ বাছাই — বাঁ দিকে লেবেল, ডানে অপশন।
// অপশনের সাথে ছবি যুক্ত থাকলে ছবিটাই দেখানো হয়।
export function ProductOptions({
  colors,
  sizes,
  colorImages = {},
  sizeImages = {},
}: {
  colors: string[];
  sizes: string[];
  /** কালার → ছবির লিংক */
  colorImages?: Record<string, string>;
  /** সাইজ → ছবির লিংক */
  sizeImages?: Record<string, string>;
}) {
  const [color, setColor] = useState<string | null>(colors[0] ?? null);
  const [size, setSize] = useState<string | null>(sizes[0] ?? null);

  if (colors.length === 0 && sizes.length === 0) return null;

  function pick(value: string, image: string | undefined, setSelected: (v: string) => void) {
    setSelected(value);
    if (image) window.dispatchEvent(new CustomEvent(IMAGE_EVENT, { detail: { url: image } }));
  }

  return (
    <div className="space-y-3 border-t pt-3 text-sm">
      {colors.length > 0 && (
        <div className="flex gap-4">
          <span className="w-24 shrink-0 pt-1.5 text-muted-foreground">কালার</span>
          <div className="flex flex-wrap gap-2">
            {colors.map((option) => {
              const image = colorImages[option];
              const selected = color === option;
              return (
                <button
                  key={option}
                  type="button"
                  onClick={() => pick(option, image, setColor)}
                  aria-pressed={selected}
                  className={cn(
                    "overflow-hidden rounded-md border-2 text-xs transition-colors",
                    selected ? "border-primary" : "border-border hover:border-primary/50"
                  )}
                >
                  {image ? (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={image} alt={option} className="size-12 object-cover" />
                      <span
                        className={cn(
                          "block px-1 py-0.5",
                          selected ? "font-semibold text-primary" : "text-foreground/80"
                        )}
                      >
                        {option}
                      </span>
                    </>
                  ) : (
                    <span
                      className={cn(
                        "block px-3 py-1.5",
                        selected ? "bg-primary/5 font-semibold text-primary" : "text-foreground/80"
                      )}
                    >
                      {option}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {sizes.length > 0 && (
        <div className="flex gap-4">
          <span className="w-24 shrink-0 pt-1.5 text-muted-foreground">সাইজ</span>
          <div className="flex flex-wrap gap-2">
            {sizes.map((option) => {
              const image = sizeImages[option];
              const selected = size === option;
              return (
                <button
                  key={option}
                  type="button"
                  onClick={() => pick(option, image, setSize)}
                  aria-pressed={selected}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 transition-colors",
                    selected
                      ? "border-primary bg-primary/5 font-semibold text-primary"
                      : "border-border text-foreground/80 hover:border-primary/50"
                  )}
                >
                  {image && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={image} alt="" className="size-6 rounded object-cover" />
                  )}
                  {option}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
