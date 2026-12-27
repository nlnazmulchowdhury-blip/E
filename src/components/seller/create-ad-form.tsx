"use client";

import { useActionState } from "react";
import { createProductAd, type AdState } from "@/lib/actions/seller-ads";
import { Button } from "@/components/ui/button";

export function CreateAdForm({ products }: { products: { id: string; title: string }[] }) {
  const [state, action, pending] = useActionState<AdState, FormData>(createProductAd, {});

  return (
    <form action={action} className="space-y-3">
      <div className="flex flex-wrap gap-3">
        <select name="productId" className="rounded border bg-background px-2 py-1.5 text-sm" required>
          <option value="">Select product</option>
          {products.map((p) => (
            <option key={p.id} value={p.id}>
              {p.title}
            </option>
          ))}
        </select>
        <select name="budget" className="rounded border bg-background px-2 py-1.5 text-sm" required defaultValue="100">
          <option value="100">৳100/day</option>
          <option value="200">৳200/day</option>
          <option value="500">৳500/day</option>
        </select>
        <Button type="submit" size="sm" disabled={pending || products.length === 0}>
          {pending ? "..." : "Boost Product"}
        </Button>
      </div>
      {state.error && <p className="text-sm text-destructive">{state.error}</p>}
      {state.message && <p className="text-sm text-success-hover">{state.message}</p>}
      <p className="text-xs text-muted-foreground">প্রথম দিনের বাজেট ওয়ালেট ব্যালেন্স থেকে কাটা হবে।</p>
    </form>
  );
}
