"use client";

import { useState } from "react";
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
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  // ফাঁকা জায়গা ছাড়া অক্ষরের সংখ্যা
  const charCount = reason.replace(/\s/g, "").length;

  async function handleCancel() {
    if (charCount < 10) {
      setError("বাতিলের কারণ লিখুন (কমপক্ষে ১০ অক্ষর)");
      return;
    }
    setError("");
    setPending(true);
    try {
      await cancelOrderWithReason(orderId, reason);
      setOpen(false);
      setReason("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "কিছু ভুল হয়েছে, আবার চেষ্টা করুন");
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" size="sm" variant="destructive">
          বাতিল করুন
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>অর্ডার বাতিল করুন</DialogTitle>
        </DialogHeader>
        <Textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          rows={3}
          spellCheck={false}
          placeholder="বাতিলের কারণ লিখুন।"
        />
        <p className="-mt-2 text-center text-[11px] text-muted-foreground">
          {charCount >= 10 ? (
            <span className="text-emerald-600">১০ অক্ষর পূর্ণ হয়েছে</span>
          ) : (
            <>আর {10 - charCount} অক্ষর বাকি</>
          )}
        </p>
        {error && <p className="text-xs text-destructive">{error}</p>}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => setOpen(false)}>
            ফিরে যান
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={pending || charCount < 10}
            onClick={handleCancel}
          >
            {pending ? "বাতিল হচ্ছে..." : "নিশ্চিতভাবে বাতিল করুন"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
