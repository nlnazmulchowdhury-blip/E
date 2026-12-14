"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { createSellerStaff, type SellerStaffState } from "@/lib/actions/seller-staff";
import { STAFF_PERMISSION_KEYS } from "@/lib/staff-permissions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";

export function SellerStaffCreateForm() {
  const t = useTranslations("SellerStaffForm");
  const tPerm = useTranslations("StaffPermission");
  const [state, formAction, pending] = useActionState<SellerStaffState, FormData>(
    createSellerStaff,
    {}
  );

  return (
    <form action={formAction} className="space-y-4 rounded-xl border p-4">
      <h2 className="font-semibold">{t("newStaff")}</h2>
      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <Label htmlFor="name">{t("name")}</Label>
          <Input id="name" name="name" placeholder={t("namePlaceholder")} />
          {state.errors?.name && (
            <p className="mt-1 text-xs text-destructive">{state.errors.name[0]}</p>
          )}
        </div>
        <div>
          <Label htmlFor="email">{t("email")}</Label>
          <Input id="email" name="email" type="email" placeholder="staff@example.com" />
          {state.errors?.email && (
            <p className="mt-1 text-xs text-destructive">{state.errors.email[0]}</p>
          )}
        </div>
        <div>
          <Label htmlFor="password">{t("password")}</Label>
          <Input id="password" name="password" type="password" />
          {state.errors?.password && (
            <p className="mt-1 text-xs text-destructive">{state.errors.password[0]}</p>
          )}
        </div>
      </div>
      <div>
        <Label>{t("permissions")}</Label>
        <div className="mt-1 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {STAFF_PERMISSION_KEYS.map((key) => (
            <label key={key} className="flex cursor-pointer items-center gap-2 text-sm">
              <Checkbox name="permissions" value={key} className="size-4" />
              {tPerm(key)}
            </label>
          ))}
        </div>
        {state.errors?.permissions && (
          <p className="mt-1 text-xs text-destructive">{state.errors.permissions[0]}</p>
        )}
      </div>
      {state.message && <p className="text-sm text-green-600">{state.message}</p>}
      <Button type="submit" disabled={pending}>
        {pending ? t("creating") : t("create")}
      </Button>
    </form>
  );
}
