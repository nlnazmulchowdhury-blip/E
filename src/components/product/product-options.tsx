"use client";

import { cn } from "@/lib/utils";

const IMAGE_EVENT = "product-image-select";

export function ProductOptions({
  colors,
  sizes,
  colorImages = {},
  sizeImages = {},
  selectedColor = null,
  selectedSize = null,
  onSelectColor,
  onSelectSize,
}: {
  colors: string[];
  sizes: string[];
  colorImages?: Record<string, string>;
  sizeImages?: Record<string, string>;
  selectedColor?: string | null;
  selectedSize?: string | null;
  onSelectColor?: (value: string) => void;
  onSelectSize?: (value: string) => void;
}) {
  if (colors.length === 0 && sizes.length === 0) return null;

  function pickColor(option: string) {
    const image = colorImages[option];
    onSelectColor?.(option);
    if (image) window.dispatchEvent(new CustomEvent(IMAGE_EVENT, { detail: { url: image } }));
  }

  function pickSize(option: string) {
    const image = sizeImages[option];
    onSelectSize?.(option);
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
              const selected = selectedColor === option;
              return (
                <button
                  key={option}
                  type="button"
                  onClick={() => pickColor(option)}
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
              const selected = selectedSize === option;
              return (
                <button
                  key={option}
                  type="button"
                  onClick={() => pickSize(option)}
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
