"use client";

import { useActionState } from "react";
import { AlertTriangle, KeyRound, Plus, Save, Store, Trash2, Truck } from "lucide-react";
import {
  deleteDeliveryCourier,
  saveDeliveryCourier,
  toggleDeliveryCourier,
  type AdminState,
} from "@/lib/actions/admin";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export type CourierFormValues = {
  id: string;
  name: string;
  apiBaseUrl: string;
  storeId: string;
  active: boolean;
  hasApiKey: boolean;
};

function CourierForm({ courier }: { courier?: CourierFormValues }) {
  const [state, formAction, pending] = useActionState<AdminState, FormData>(
    saveDeliveryCourier.bind(null, courier?.id ?? ""),
    {}
  );

  return (
    <form action={formAction} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor={`courier-name-${courier?.id ?? "new"}`}>কুরিয়ারের নাম</Label>
          <Input
            id={`courier-name-${courier?.id ?? "new"}`}
            name="name"
            defaultValue={courier?.name ?? ""}
            placeholder="যেমন: Sundarban Courier"
            required
            maxLength={40}
          />
          {state.errors?.name && (
            <p className="mt-1 text-xs text-destructive">{state.errors.name[0]}</p>
          )}
        </div>
        <div>
          <Label htmlFor={`courier-store-${courier?.id ?? "new"}`}>
            স্টোর / মার্চেন্ট আইডি
          </Label>
          <Input
            id={`courier-store-${courier?.id ?? "new"}`}
            name="storeId"
            defaultValue={courier?.storeId ?? ""}
            placeholder="কুরিয়ার ড্যাশবোর্ডের merchant/store id"
            maxLength={60}
          />
          <p className="mt-1 text-[11px] text-muted-foreground">
            RedX-এর মতো কুরিয়ারে pickup store id লাগে; খালি রাখলে sandbox-এর প্রথম store ব্যবহার হয়।
          </p>
          {state.errors?.storeId && (
            <p className="mt-1 text-xs text-destructive">{state.errors.storeId[0]}</p>
          )}
        </div>
        <div>
          <Label htmlFor={`courier-url-${courier?.id ?? "new"}`}>API URL</Label>
          <Input
            id={`courier-url-${courier?.id ?? "new"}`}
            name="apiBaseUrl"
            defaultValue={courier?.apiBaseUrl ?? ""}
            placeholder="https://api.example.com/v1"
          />
          {state.errors?.apiBaseUrl && (
            <p className="mt-1 text-xs text-destructive">{state.errors.apiBaseUrl[0]}</p>
          )}
        </div>
        <div>
          <Label htmlFor={`courier-key-${courier?.id ?? "new"}`}>API Key</Label>
          <Input
            id={`courier-key-${courier?.id ?? "new"}`}
            name="apiKey"
            type="password"
            autoComplete="off"
            placeholder={
              courier?.hasApiKey ? "•••••• (পরিবর্তন না করতে খালি রাখুন)" : "কুরিয়ারের API key"
            }
          />
          <p className="mt-1 text-[11px] text-muted-foreground">
            কী শুধু সার্ভারে সংরক্ষিত থাকে; সেলার এটি দেখতে পায় না।
          </p>
        </div>
      </div>

      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="active"
          defaultChecked={courier ? courier.active : true}
          className="size-4 accent-[var(--price)]"
        />
        সেলার এই কুরিয়ার বেছে নিতে পারবে
      </label>

      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" size="sm" disabled={pending}>
          {courier ? <Save className="size-4" /> : <Plus className="size-4" />}
          {pending ? "সেভ হচ্ছে..." : courier ? "সেভ করুন" : "কুরিয়ার যোগ করুন"}
        </Button>
        {state.message && !state.errors && (
          <span className="text-xs text-success">{state.message}</span>
        )}
      </div>
    </form>
  );
}

export function DeliveryCourierCreate() {
  return (
    <div className="rounded-xl border bg-card p-5">
      <div className="mb-4 flex items-center gap-2">
        <Plus className="size-4 text-primary" />
        <h2 className="font-semibold">নতুন ডেলিভারি API যোগ করুন</h2>
      </div>
      <CourierForm />
    </div>
  );
}

export function DeliveryCourierRow({ courier }: { courier: CourierFormValues }) {
  const missingStoreId = !courier.storeId;
  const needsStoreId = courier.id === "REDX" || /redx/i.test(courier.name);
  const warnStoreId = missingStoreId && needsStoreId;
  return (
    <div className={`rounded-xl border bg-card ${warnStoreId ? "border-primary" : ""}`}>
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex items-center gap-3">
          <span className="grid size-9 place-items-center rounded-full bg-primary/10 text-primary">
            <Truck className="size-4" />
          </span>
          <div>
            <p className="font-semibold">{courier.name}</p>
            <p className="text-xs text-muted-foreground">
              {courier.apiBaseUrl || "API URL দেওয়া নেই"} • ID: {courier.id}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
              courier.active
                ? "bg-success-soft text-success-hover"
                : "bg-muted text-muted-foreground"
            }`}
          >
            {courier.active ? "সেলারের জন্য চালু" : "বন্ধ"}
          </span>
          <span
            className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
              courier.hasApiKey
                ? "bg-success-soft text-success-hover"
                : "bg-primary text-warning-hover"
            }`}
          >
            <KeyRound className="size-3" />
            {courier.hasApiKey ? "API key সেট" : "API key নেই"}
          </span>
          <span
            className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
              missingStoreId
                ? warnStoreId
                  ? "bg-primary text-warning-hover"
                  : "bg-muted text-muted-foreground"
                : "bg-info-soft text-info-hover"
            }`}
          >
            <Store className="size-3" />
            {missingStoreId ? "Store ID নেই" : `Store ID: ${courier.storeId}`}
          </span>
          {warnStoreId && (
            <span className="flex items-center gap-1 text-[11px] text-warning-hover">
              <AlertTriangle className="size-3" />
              store id সেট করুন
            </span>
          )}
          <form action={toggleDeliveryCourier.bind(null, courier.id)}>
            <Button type="submit" size="sm" variant="outline">
              {courier.active ? "বন্ধ করুন" : "চালু করুন"}
            </Button>
          </form>
          <form action={deleteDeliveryCourier.bind(null, courier.id)}>
            <Button type="submit" size="sm" variant="ghost" aria-label="কুরিয়ার মুছুন">
              <Trash2 className="size-4 text-destructive" />
            </Button>
          </form>
        </div>
      </div>

      <details className="border-t">
        <summary className="cursor-pointer px-4 py-2 text-sm text-muted-foreground hover:text-foreground">
          API তথ্য এডিট করুন
        </summary>
        <div className="border-t bg-muted/20 p-4">
          <CourierForm courier={courier} />
        </div>
      </details>
    </div>
  );
}