"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { addToCart } from "@/lib/actions/cart";

export function OrderButton({
  productId,
  disabled = false,
  className,
}: {
  productId: string;
  disabled?: boolean;
  className?: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function handleClick() {
    startTransition(async () => {
      try {
        await addToCart(productId, 1, null, null, null);
        router.push("/checkout");
      } catch (e) {
        const digest = (e as { digest?: unknown } | null)?.digest;
        if (typeof digest === "string" && digest.startsWith("NEXT_REDIRECT")) throw e;
        toast.error(e instanceof Error ? e.message : "কিছু ভুল হয়েছে");
      }
    });
  }

  return (
    <Button
      onClick={handleClick}
      disabled={disabled || isPending}
      variant="outline"
      className={cn(className)}
    >
      অর্ডার
    </Button>
  );
}
