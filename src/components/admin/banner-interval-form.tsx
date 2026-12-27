"use client";

import { useActionState } from "react";
import { saveBannerInterval, type AdminState } from "@/lib/actions/admin";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function BannerIntervalForm({ defaultValue }: { defaultValue: number }) {
  const [state, formAction, pending] = useActionState<AdminState, FormData>(saveBannerInterval, {});

  return (
    <form action={formAction} className="flex flex-wrap items-start gap-3">
      <div>
        <label htmlFor="intervalSeconds" className="mb-1.5 block text-sm font-medium">
          কত সেকেন্ড পর পর ব্যানার বদলাবে
        </label>
        <Input
          key={defaultValue}
          id="intervalSeconds"
          name="intervalSeconds"
          type="number"
          min={2}
          max={60}
          step={1}
          defaultValue={defaultValue}
          className="w-32"
        />
        {state.errors?.intervalSeconds && (
          <p className="mt-1 text-xs text-destructive">{state.errors.intervalSeconds[0]}</p>
        )}
      </div>
      <div className="pt-6">
        <Button type="submit" disabled={pending}>
          {pending ? "সেভ হচ্ছে..." : "সেভ করুন"}
        </Button>
      </div>
      {state.message && !state.errors && (
        <p className="pt-7 text-sm text-success-hover">{state.message}</p>
      )}
    </form>
  );
}
