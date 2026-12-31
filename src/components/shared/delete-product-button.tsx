"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";

// এডিট পেজ থেকে ডিলিট — সফট ডিলিট শেষে লিস্ট পেজে ফিরে যায়,
// নাহলে ডিলিট হওয়া প্রোডাক্টের এডিট পেজ রিফ্রেশে 404 দেখাবে।
export default function DeleteProductButton({
  action,
  redirectTo,
  confirmMessage,
}: {
  action: () => Promise<void>;
  redirectTo: string;
  confirmMessage?: string;
}) {
  const t = useTranslations("SellerProducts");
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const confirmText = confirmMessage ?? t("deleteConfirm");

  return (
    <form
      action={async () => {
        setPending(true);
        try {
          await action();
          router.push(redirectTo);
        } finally {
          setPending(false);
        }
      }}
      onSubmit={(e) => {
        if (!window.confirm(confirmText)) e.preventDefault();
      }}
    >
      <Button type="submit" variant="destructive" size="sm" disabled={pending}>
        {pending ? t("deletingProduct") : t("deleteProduct")}
      </Button>
    </form>
  );
}
