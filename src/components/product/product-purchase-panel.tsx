"use client";

import { useState } from "react";
import { ProductOptions } from "@/components/product/product-options";
import { ProductActions } from "@/components/product/product-actions";

export function ProductPurchasePanel({
  productId,
  outOfStock,
  stock,
  initialWishlisted,
  colors,
  sizes,
  colorImages,
  sizeImages,
}: {
  productId: string;
  outOfStock: boolean;
  stock: number;
  initialWishlisted: boolean;
  colors: string[];
  sizes: string[];
  colorImages?: Record<string, string>;
  sizeImages?: Record<string, string>;
}) {
  const [color, setColor] = useState<string | null>(colors[0] ?? null);
  const [size, setSize] = useState<string | null>(sizes[0] ?? null);

  return (
    <>
      <ProductOptions
        colors={colors}
        sizes={sizes}
        colorImages={colorImages}
        sizeImages={sizeImages}
        selectedColor={color}
        selectedSize={size}
        onSelectColor={setColor}
        onSelectSize={setSize}
      />
      <ProductActions
        productId={productId}
        outOfStock={outOfStock}
        stock={stock}
        initialWishlisted={initialWishlisted}
        color={color}
        size={size}
      />
    </>
  );
}
