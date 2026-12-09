"use client";

import { useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

const OPTIONS = [
  { value: "popular", label: "Popular" },
  { value: "newest", label: "Newest" },
  { value: "price-low", label: "Price: Low to High" },
  { value: "price-high", label: "Price: High to Low" },
];

// শপ পেজের সর্ট সিলেক্ট — আগে onChangeহীন থাকায় কিছুই করত না;
// এখন URL-এ ?sort= বসিয়ে সার্ভার থেকে সাজানো তালিকা আনে।
export function ShopSortSelect({ value }: { value: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  function handleChange(event: React.ChangeEvent<HTMLSelectElement>) {
    const next = event.target.value;
    const params = new URLSearchParams(searchParams.toString());
    if (next === "popular") params.delete("sort");
    else params.set("sort", next);
    const query = params.toString();
    startTransition(() => {
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    });
  }

  return (
    <select
      aria-label="Sort products"
      value={value}
      onChange={handleChange}
      disabled={isPending}
      className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
    >
      {OPTIONS.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}
