"use client";

import { useEffect, useState, useTransition } from "react";
import { Heart } from "lucide-react";
import { toggleWishlist } from "@/lib/actions/wishlist";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function WishlistButton({
  productId,
  initialWishlisted,
  variant = "overlay",
  className,
}: {
  productId: string;
  initialWishlisted: boolean;
  variant?: "overlay" | "inline";
  className?: string;
}) {
  const [wishlisted, setWishlisted] = useState(initialWishlisted);
  const [isPending, startTransition] = useTransition();

  // পেজ রিফ্রেশ হলে সার্ভার থেকে আসা সত্যিকারের অবস্থাটাই দেখাই
  useEffect(() => {
    setWishlisted(initialWishlisted);
  }, [initialWishlisted]);

  function handleToggle() {
    startTransition(async () => {
      const next = !wishlisted;
      setWishlisted(next);
      try {
        // অ্যাকশনই সত্যিকারের নতুন অবস্থা ফেরত দেয় — সেটাই চূড়ান্ত
        const result = await toggleWishlist(productId);
        setWishlisted(result.wishlisted);
      } catch {
        setWishlisted(!next);
      }
    });
  }

  const heart = (
    <Heart
      className={`size-4 ${wishlisted ? "fill-danger text-danger" : "text-muted-foreground"}`}
    />
  );

  if (variant === "overlay") {
    return (
      <Button
        variant="ghost"
        size="icon"
        className={cn(
          "absolute right-2 top-2 z-10 rounded-full bg-background/80 backdrop-blur",
          className
        )}
        onClick={handleToggle}
        disabled={isPending}
        aria-pressed={wishlisted}
        aria-label={wishlisted ? "উইশলিস্ট থেকে সরান" : "উইশলিস্টে যোগ করুন"}
      >
        {heart}
      </Button>
    );
  }

  return (
    <Button
      variant="outline"
      size="icon"
      className={cn("shrink-0", wishlisted && "border-danger/30 bg-danger-soft")}
      onClick={handleToggle}
      disabled={isPending}
      aria-pressed={wishlisted}
      aria-label={wishlisted ? "উইশলিস্ট থেকে সরান" : "উইশলিস্টে যোগ করুন"}
    >
      {heart}
    </Button>
  );
}
