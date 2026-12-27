"use client";

import { useActionState, useState } from "react";
import {
  createCategoryAction,
  updateCategoryAction,
  type AdminCategoryState,
} from "@/lib/actions/admin-category";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ImageUrlInput } from "@/components/shared/image-url-input";
import { cn } from "@/lib/utils";

export type CategoryFormCategory = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  parentId: string | null;
  sortOrder: number;
  isActive: boolean;
};

type ParentOption = { id: string; name: string; parentId: string | null };

function pathLabel(options: ParentOption[]) {
  const byId = new Map(options.map((c) => [c.id, c]));
  return (id: string): string => {
    const parts: string[] = [];
    const seen = new Set<string>();
    let current = byId.get(id);
    while (current && !seen.has(current.id)) {
      seen.add(current.id);
      parts.unshift(current.name);
      current = current.parentId ? byId.get(current.parentId) : undefined;
    }
    return parts.join(" › ");
  };
}

function descendantIds(options: ParentOption[], rootId: string) {
  const childrenOf = new Map<string | null, ParentOption[]>();
  for (const c of options) {
    const list = childrenOf.get(c.parentId) ?? [];
    list.push(c);
    childrenOf.set(c.parentId, list);
  }
  const out = new Set<string>();
  const stack = [...(childrenOf.get(rootId) ?? [])];
  while (stack.length) {
    const node = stack.pop()!;
    if (out.has(node.id)) continue;
    out.add(node.id);
    stack.push(...(childrenOf.get(node.id) ?? []));
  }
  return out;
}

export function CategoryForm({
  mode,
  category,
  parentOptions,
}: {
  mode: "create" | "edit";
  category?: CategoryFormCategory;
  parentOptions: ParentOption[];
}) {
  const action =
    mode === "edit" && category
      ? updateCategoryAction.bind(null, category.id)
      : createCategoryAction;
  const [state, formAction, pending] = useActionState<AdminCategoryState, FormData>(action, {});
  const [imageUrl, setImageUrl] = useState(category?.imageUrl ?? "");
  const [isActive, setIsActive] = useState(category?.isActive ?? true);

  // নিজে ও নিজের বংশধরকে প্যারেন্ট হিসেবে দেখানো যাবে না (সার্কুলার ঠেকাতে)
  const excluded = new Set<string>();
  if (category) {
    excluded.add(category.id);
    for (const id of descendantIds(parentOptions, category.id)) excluded.add(id);
  }
  const toPath = pathLabel(parentOptions);
  const choices = parentOptions
    .filter((c) => !excluded.has(c.id))
    .map((c) => ({ id: c.id, label: toPath(c.id) }))
    .sort((a, b) => a.label.localeCompare(b.label, "bn"));

  return (
    <form action={formAction} className="space-y-4">
      <div>
        <Label htmlFor="name">ক্যাটাগরির নাম</Label>
        <Input
          id="name"
          name="name"
          placeholder="যেমন: Electronics"
          defaultValue={category?.name ?? ""}
        />
        {state.errors?.name && (
          <p className="mt-1 text-xs text-destructive">{state.errors.name[0]}</p>
        )}
      </div>

      <div>
        <Label htmlFor="slug">স্লাগ (ঐচ্ছিক)</Label>
        <Input
          id="slug"
          name="slug"
          placeholder="খালি রাখলে নাম থেকে তৈরি হবে"
          defaultValue={category?.slug ?? ""}
        />
      </div>

      <div>
        <Label htmlFor="parentId">প্যারেন্ট ক্যাটাগরি (ঐচ্ছিক)</Label>
        <select
          id="parentId"
          name="parentId"
          className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
          defaultValue={category?.parentId ?? ""}
        >
          <option value="">— কোনোটি না (রুট) —</option>
          {choices.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
        <p className="mt-1 text-xs text-muted-foreground">
          যত গভীরে চাই তত স্তর তৈরি করা যায় — কোনো স্তর-সীমা নেই
        </p>
      </div>

      <div>
        <Label htmlFor="description">বিবরণ (ঐচ্ছিক)</Label>
        <Textarea
          id="description"
          name="description"
          rows={2}
          defaultValue={category?.description ?? ""}
        />
      </div>

      <ImageUrlInput
        id="imageUrl"
        name="imageUrl"
        single
        value={imageUrl}
        onValueChange={setImageUrl}
        placeholder="ক্যাটাগরির ছবির লিংক"
      />

      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label htmlFor="sortOrder">ক্রম (sortOrder)</Label>
          <Input
            id="sortOrder"
            name="sortOrder"
            type="number"
            step="1"
            defaultValue={category?.sortOrder ?? 0}
          />
        </div>
        <div className="flex items-end pb-2">
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input type="hidden" name="isActive" value="false" />
            <input
              type="checkbox"
              name="isActive"
              value="true"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="size-4 accent-primary"
            />
            চালু (Active)
          </label>
        </div>
      </div>

      <Button type="submit" disabled={pending} className={cn("w-full sm:w-auto")}>
        {pending ? "সংরক্ষণ হচ্ছে..." : mode === "edit" ? "আপডেট করুন" : "ক্যাটাগরি তৈরি করুন"}
      </Button>

      {state.message && (
        <p
          className={cn(
            "text-sm",
            state.errors ? "text-destructive" : "text-success"
          )}
        >
          {state.message}
        </p>
      )}
    </form>
  );
}
