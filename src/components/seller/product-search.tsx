"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";

export function ProductSearch({
  initialQ,
  filter,
}: {
  initialQ: string;
  filter: string;
}) {
  const t = useTranslations("Common");
  const [q, setQ] = useState(initialQ);
  const router = useRouter();
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const t = setTimeout(() => {
      const params = new URLSearchParams();
      if (filter && filter !== "all") params.set("filter", filter);
      if (q.trim()) params.set("q", q.trim());
      const qs = params.toString();
      router.replace(`/seller/products${qs ? `?${qs}` : ""}`);
    }, 350);
    return () => clearTimeout(t);
  }, [q, filter, router]);

  return (
    <input
      type="search"
      value={q}
      onChange={(e) => setQ(e.target.value)}
      placeholder={t("searchProducts")}
      className="w-full max-w-sm rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
      aria-label={t("searchProducts")}
    />
  );
}