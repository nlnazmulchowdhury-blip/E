"use client";

import { useActionState } from "react";
import {
  appealReturnRequest,
  createReturnRequest,
  type ReturnActionState,
} from "@/lib/actions/returns";
import { Button } from "@/components/ui/button";

export type CustomerReturnItem = {
  id: string;
  title: string;
};

export type CustomerReturnRequest = {
  id: string;
  orderItemId: string;
  status: string;
  reason: string;
  requestType: string;
  appealed: boolean;
  appealNote: string | null;
  adminDecision: string | null;
};

const STATUS_LABEL: Record<string, string> = {
  REQUESTED: "সেলারের পর্যালোচনার অপেক্ষায়",
  APPROVED: "অনুমোদিত",
  REJECTED: "বাতিল",
  REFUNDED: "রিফান্ড সম্পন্ন",
};

function CreateReturnForm({ itemId }: { itemId: string }) {
  const [state, action, pending] = useActionState<ReturnActionState, FormData>(
    createReturnRequest,
    {}
  );
  return (
    <form action={action} className="mt-2 space-y-2">
      <input type="hidden" name="orderItemId" value={itemId} />
      <div className="flex flex-wrap gap-2">
        <select
          name="requestType"
          className="h-8 rounded-md border border-input bg-background px-2 text-xs"
          defaultValue="REFUND"
        >
          <option value="REFUND">টাকা ফেরত (Refund)</option>
          <option value="REPLACEMENT">রিপ্লেসমেন্ট</option>
        </select>
        <input
          name="reason"
          required
          placeholder="রিটার্নের কারণ"
          className="h-8 min-w-40 flex-1 rounded-md border border-input bg-background px-2 text-xs"
        />
      </div>
      <textarea
        name="details"
        rows={2}
        placeholder="বিস্তারিত (ঐচ্ছিক)"
        className="w-full rounded-md border border-input bg-background px-2 py-1 text-xs"
      />
      <textarea
        name="images"
        rows={2}
        placeholder="ছবির লিংক (প্রতি লাইনে একটি, ঐচ্ছিক)"
        className="w-full rounded-md border border-input bg-background px-2 py-1 text-xs"
      />
      <Button type="submit" size="sm" disabled={pending}>
        {pending ? "..." : "রিটার্ন রিকোয়েস্ট পাঠান"}
      </Button>
      {state.error && <p className="text-xs text-destructive">{state.error}</p>}
      {state.message && <p className="text-xs text-success-hover">{state.message}</p>}
    </form>
  );
}

function AppealForm({ requestId }: { requestId: string }) {
  const [state, action, pending] = useActionState<ReturnActionState, FormData>(
    appealReturnRequest,
    {}
  );
  return (
    <form action={action} className="mt-2 space-y-2">
      <input type="hidden" name="requestId" value={requestId} />
      <textarea
        name="appealNote"
        rows={2}
        required
        placeholder="কেন সেলারের সিদ্ধান্ত ঠিক নয় — অ্যাডমিনকে জানান"
        className="w-full rounded-md border border-input bg-background px-2 py-1 text-xs"
      />
      <Button type="submit" size="sm" variant="outline" disabled={pending}>
        {pending ? "..." : "অ্যাডমিনের কাছে আপিল করুন"}
      </Button>
      {state.error && <p className="text-xs text-destructive">{state.error}</p>}
      {state.message && <p className="text-xs text-success-hover">{state.message}</p>}
    </form>
  );
}

export function OrderReturnsPanel({
  items,
  requests,
}: {
  items: CustomerReturnItem[];
  requests: CustomerReturnRequest[];
}) {
  if (items.length === 0) return null;
  const byItem = new Map(requests.map((r) => [r.orderItemId, r]));

  return (
    <section className="mt-6 overflow-hidden rounded-2xl border bg-card shadow-sm">
      <div className="flex items-center gap-2 border-b px-5 py-4">
        <h2 className="text-sm font-bold">রিটার্ন ও রিফান্ড</h2>
      </div>
      <div className="divide-y px-5">
        {items.map((item) => {
          const req = byItem.get(item.id);
          const decisionLabel =
            req?.adminDecision === "CUSTOMER"
              ? "অ্যাডমিন সিদ্ধান্ত: কাস্টমারের পক্ষে"
              : req?.adminDecision === "50_50"
                ? "অ্যাডমিন সিদ্ধান্ত: ৫০-৫০"
                : req?.adminDecision === "SELLER"
                  ? "অ্যাডমিন সিদ্ধান্ত: সেলারের পক্ষে"
                  : null;
          return (
            <div key={item.id} className="py-3 text-xs">
              <p className="font-semibold">{item.title}</p>
              {req ? (
                <div className="mt-1 space-y-1">
                  <p className="text-muted-foreground">
                    স্ট্যাটাস:{" "}
                    <span className="font-medium text-foreground">
                      {STATUS_LABEL[req.status] ?? req.status}
                    </span>
                    {req.requestType === "REPLACEMENT" ? " · রিপ্লেসমেন্ট" : " · রিফান্ড"}
                  </p>
                  <p className="text-muted-foreground">কারণ: {req.reason}</p>
                  {req.appealed && (
                    <p>আপিল: {req.appealNote ?? "অ্যাডমিনের কাছে পাঠানো হয়েছে"}</p>
                  )}
                  {decisionLabel && <p className="font-medium">{decisionLabel}</p>}
                  {req.status === "REJECTED" && !req.appealed && (
                    <AppealForm requestId={req.id} />
                  )}
                </div>
              ) : (
                <details className="mt-1">
                  <summary className="cursor-pointer font-medium text-primary">
                    রিটার্ন রিকোয়েস্ট করুন
                  </summary>
                  <CreateReturnForm itemId={item.id} />
                </details>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
