"use client";

import { useEffect } from "react";

// পেমেন্ট সফলের পর অর্ডার পেজ থেকে ব্যাক বাটনে EPS পেমেন্ট পেজে ফেরত যাওয়া আটকায়
export function BackButtonGuard() {
  useEffect(() => {
    window.history.pushState(null, "", window.location.href);
    const onPopState = () => {
      window.history.pushState(null, "", window.location.href);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);
  return null;
}
