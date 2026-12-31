"use client";

import { useActionState } from "react";
import { saveSellerPanelSettings, type AdminState } from "@/lib/actions/admin";
import { SELLER_PANEL_MODULES } from "@/lib/seller-panel-modules";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";

export type SellerPanelSettingsDefaults = {
  modules: Record<string, boolean>;
  announcement: string;
  autoApproveProducts: boolean;
  minWithdrawal: number;
};

const GROUPS = Array.from(new Set(SELLER_PANEL_MODULES.map((m) => m.group)));

export function SellerPanelSettingsForm({
  defaults,
}: {
  defaults: SellerPanelSettingsDefaults;
}) {
  const [state, formAction, pending] = useActionState<AdminState, FormData>(
    saveSellerPanelSettings,
    {}
  );

  return (
    <form action={formAction} className="space-y-6">
      <div className="rounded-xl border bg-card p-4">
        <p className="mb-1 text-sm font-semibold">সেলার প্যানেলের মেনু ও ফিচার</p>
        <p className="mb-4 text-xs text-muted-foreground">
          টিক তুলে দিলে সেলার সেই সেকশন মেনুতে দেখবে না এবং সরাসরি লিংকে গেলেও ঢুকতে পারবে না।
        </p>
        <div className="space-y-4">
          {GROUPS.map((group) => (
            <div key={group}>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {group}
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                {SELLER_PANEL_MODULES.filter((m) => m.group === group).map((mod) => (
                  <label
                    key={mod.key}
                    className="flex cursor-pointer items-center gap-2 text-sm"
                  >
                    <Checkbox
                      name={`module_${mod.key}`}
                      className="size-4"
                      defaultChecked={defaults.modules[mod.key] !== false}
                    />
                    {mod.label}
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-xl border bg-card p-4">
        <p className="mb-3 text-sm font-semibold">ডিফল্ট সেটিংস</p>
        <div className="space-y-4">
          <div>
            <Label htmlFor="announcement">সেলার প্যানেলের ঘোষণা (খালি রাখলে দেখাবে না)</Label>
            <Input
              id="announcement"
              name="announcement"
              defaultValue={defaults.announcement}
              placeholder="যেমন: ঈদ অফারে কমিশন ৩% — ৩০ এপ্রিল পর্যন্ত"
            />
            {state.errors?.announcement && (
              <p className="mt-1 text-xs text-destructive">{state.errors.announcement[0]}</p>
            )}
          </div>
          <div className="max-w-xs">
            <Label htmlFor="minWithdrawal">সর্বনিম্ন উইথড্র পরিমাণ (টাকা)</Label>
            <Input
              id="minWithdrawal"
              name="minWithdrawal"
              type="number"
              min={100}
              defaultValue={defaults.minWithdrawal}
            />
            {state.errors?.minWithdrawal && (
              <p className="mt-1 text-xs text-destructive">{state.errors.minWithdrawal[0]}</p>
            )}
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <Checkbox
              name="autoApproveProducts"
              className="size-4"
              defaultChecked={defaults.autoApproveProducts}
            />
            সেলারের নতুন ও এডিট করা প্রোডাক্ট অটো-অনুমোদন হবে
          </label>
          <p className="text-xs text-muted-foreground">
            বন্ধ থাকলে প্রোডাক্ট অ্যাডমিন অনুমোদনের জন্য অপেক্ষা করবে।
          </p>
        </div>
      </div>

      <Button type="submit" disabled={pending}>
        {pending ? "সেভ হচ্ছে..." : "সেটিংস সেভ করুন"}
      </Button>

      {state.message && !state.errors && (
        <p className="rounded-lg bg-success-soft p-3 text-sm text-success-hover">{state.message}</p>
      )}
    </form>
  );
}
