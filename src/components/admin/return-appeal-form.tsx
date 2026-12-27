"use client";

import { useActionState } from "react";
import { decideReturnAppeal, type AdminState } from "@/lib/actions/admin";
import { Button } from "@/components/ui/button";

export function ReturnAppealForm({ requestId, itemTotal }: { requestId: string; itemTotal: number }) {
  const [state, action, pending] = useActionState<AdminState, FormData>(decideReturnAppeal, {});
  const half = Math.round(itemTotal / 2);

  return (
    <form action={action} className="mt-3 space-y-2 rounded-lg border bg-muted/30 p-3">
      <input type="hidden" name="requestId" value={requestId} />
      <input
        name="adminNote"
        placeholder="সিদ্ধান্তের কারণ (ঐচ্ছিক)"
        className="h-8 w-full rounded-md border border-input bg-background px-2 text-xs"
      />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" name="decision" value="CUSTOMER" size="sm" disabled={pending}>
          Customer — রিফান্ড ৳{itemTotal}
        </Button>
        <Button type="submit" name="decision" value="50_50" size="sm" variant="outline" disabled={pending}>
          50-50 — রিফান্ড ৳{half}
        </Button>
        <Button type="submit" name="decision" value="SELLER" size="sm" variant="destructive" disabled={pending}>
          Seller — আপিল বাতিল
        </Button>
      </div>
      {state?.message && <p className="text-xs text-muted-foreground">{state.message}</p>}
      {state?.errors?.decision && (
        <p className="text-xs text-destructive">{state.errors.decision[0]}</p>
      )}
    </form>
  );
}
