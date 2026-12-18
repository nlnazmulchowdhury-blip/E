"use client";

import { useActionState } from "react";
import { createCategory, type AdminState } from "@/lib/actions/admin";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

type ParentOption = { id: string; name: string; parentId?: string | null };

export function CategoryForm({ parentOptions }: { parentOptions: ParentOption[] }) {
  const [state, formAction, pending] = useActionState<AdminState, FormData>(
    createCategory,
    {}
  );

  // গাছে সর্বোচ্চ ৩ স্তর: রুট › সাব-ক্যাটাগরি; লেভেল-৩ ক্যাটাগরির আর নিচে সন্তান বসানো যাবে না
  const byId = new Map(parentOptions.map((c) => [c.id, c]));
  const depthOf = (c: ParentOption): number => {
    let depth = 1;
    let cur: ParentOption | undefined = c;
    const seen = new Set<string>([c.id]);
    while (cur?.parentId && byId.has(cur.parentId) && !seen.has(cur.parentId)) {
      seen.add(cur.parentId);
      cur = byId.get(cur.parentId);
      depth++;
    }
    return depth;
  };
  const sortedParents = parentOptions
    .filter((c) => !c.name.includes("→") && depthOf(c) < 3)
    .map((c) => ({
      ...c,
      label: c.parentId && byId.has(c.parentId) ? `${byId.get(c.parentId)!.name} › ${c.name}` : c.name,
    }))
    .sort((a, b) => a.label.localeCompare(b.label, "bn"));

  return (
    <form action={formAction} className="space-y-4">
      <div>
        <Label htmlFor="name">ক্যাটাগরির নাম</Label>
        <Input id="name" name="name" placeholder="যেমন: Electronics" />
        {state.errors?.name && (
          <p className="mt-1 text-xs text-destructive">{state.errors.name[0]}</p>
        )}
      </div>
      <div>
        <Label htmlFor="description">বিবরণ (ঐচ্ছিক)</Label>
        <Textarea id="description" name="description" rows={2} />
      </div>
      <div>
        <Label htmlFor="parentId">প্যারেন্ট ক্যাটাগরি (ঐচ্ছিক)</Label>
        <select
          id="parentId"
          name="parentId"
          className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
          defaultValue=""
        >
          <option value="">— কোনোটি না —</option>
          {sortedParents.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? "তৈরি হচ্ছে..." : "ক্যাটাগরি তৈরি করুন"}
      </Button>
      {state.message && !state.errors && (
        <p className="text-sm text-emerald-600">{state.message}</p>
      )}
    </form>
  );
}
