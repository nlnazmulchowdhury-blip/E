"use client";

import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";

export function PaymentSuccessCleaner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  useEffect(() => {
    if (searchParams.get("payment") === "success") {
      const url = window.location.pathname;
      router.replace(url);
    }
  }, [router, searchParams]);
  return null;
}