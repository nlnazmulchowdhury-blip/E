"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { bulkUpdateProducts, bulkApplyDiscount } from "@/lib/actions/seller";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

function getSelectedIds() {
  return Array.from(document.querySelectorAll<HTMLInputElement>(".product-checkbox:checked")).map((el) => el.value);
}

export function BulkProductActions() {
  const router = useRouter();
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function run(fn: () => Promise<{ ok?: boolean; error?: string }>) {
    setError("");
    startTransition(async () => {
      const res = await fn();
      if (res?.error) setError(res.error);
      router.refresh();
    });
  }

  return (
    <div className="mb-4 rounded-xl border bg-card p-3">
      <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm font-medium">Bulk:</span>
      <Input
        type="number"
        placeholder="Price"
        value={price}
        onChange={(e) => setPrice(e.target.value)}
        className="h-8 w-24"
      />
      <Button
        size="sm"
        variant="outline"
        disabled={pending}
        onClick={() => {
          const ids = getSelectedIds();
          if (!ids.length) return setError("প্রোডাক্ট সিলেক্ট করুন");
          if (price === "" || Number(price) <= 0) return setError("সঠিক দাম দিন");
          run(() => bulkUpdateProducts(ids, { price: Number(price) }));
        }}
      >
        Update Price
      </Button>
      <Input
        type="number"
        placeholder="Stock"
        value={stock}
        onChange={(e) => setStock(e.target.value)}
        className="h-8 w-24"
      />
      <Button
        size="sm"
        variant="outline"
        disabled={pending}
        onClick={() => {
          const ids = getSelectedIds();
          if (!ids.length) return setError("প্রোডাক্ট সিলেক্ট করুন");
          if (stock === "" || !Number.isInteger(Number(stock)) || Number(stock) < 0) {
            return setError("স্টক ০ বা তার বেশি পূর্ণ সংখ্যায় দিন");
          }
          run(() => bulkUpdateProducts(ids, { stock: Number(stock) }));
        }}
      >
        Update Stock
      </Button>
      <Button
        size="sm"
        variant="outline"
        disabled={pending}
        onClick={() => {
          const ids = getSelectedIds();
          if (!ids.length) return setError("প্রোডাক্ট সিলেক্ট করুন");
          run(() => bulkApplyDiscount(ids, 10));
        }}
      >
        10% Discount
      </Button>
      </div>
      {error && <p className="mt-2 text-xs text-destructive">{error}</p>}
    </div>
  );
}
