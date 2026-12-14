"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { cancelOrderWithReason } from "@/lib/actions/orders";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export function CancelOrderButton({ orderId }: { orderId: string }) {
  const t = useTranslations("SellerCancel");
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  // ফাঁকা জায়গা ছাড়া অক্ষরের সংখ্যা
  const charCount = reason.replace(/\s/g, "").length;

  async function handleCancel() {
    if (charCount < 10) {
      setError(t("reasonRequired"));
      return;
    }
    setError("");
    setPending(true);
    try {
      await cancelOrderWithReason(orderId, reason);
      setOpen(false);
      setReason("");
    } catch (e) {
      setError(e instanceof Error ? e.message : t("genericError"));
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" size="sm" variant="destructive">
          {t("trigger")}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
        </DialogHeader>
        <Textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          rows={3}
          spellCheck={false}
          placeholder={t("placeholder")}
        />
        <p className="-mt-2 text-center text-[11px] text-muted-foreground">
          {charCount >= 10 ? (
            <span className="text-emerald-600">{t("enough")}</span>
          ) : (
            <>{t("remaining", { count: 10 - charCount })}</>
          )}
        </p>
        {error && <p className="text-xs text-destructive">{error}</p>}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => setOpen(false)}>
            {t("goBack")}
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={pending || charCount < 10}
            onClick={handleCancel}
          >
            {pending ? t("pending") : t("confirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
