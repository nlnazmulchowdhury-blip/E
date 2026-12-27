"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronDown, ChevronRight, ImageIcon, Pencil, Plus, Trash2 } from "lucide-react";
import { buildCategoryTree, type CategoryNode } from "@/lib/category-tree";
import { toggleCategoryActiveAction, deleteCategoryAction } from "@/lib/actions/admin-category";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type AdminTreeCategory = CategoryNode & {
  slug: string;
  isActive: boolean;
  imageUrl: string | null;
  productCount: number;
  productCountAll: number;
  childCount: number;
  attributeCount: number;
};

export function DeleteCategoryButton({
  id,
  disabled,
  reason,
  redirectTo,
}: {
  id: string;
  disabled: boolean;
  reason?: string;
  redirectTo?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  if (disabled) {
    return (
      <span className="text-xs text-muted-foreground" title={reason}>
        {reason ?? "মুছা যাবে না"}
      </span>
    );
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={pending}
        className="text-destructive hover:bg-destructive/10 hover:text-destructive"
        onClick={() => {
          if (!window.confirm("এই ক্যাটাগরি মুছে ফেলবেন? এটি ফেরত আনা যাবে না।")) return;
          setError(null);
          startTransition(async () => {
            try {
              await deleteCategoryAction(id);
              if (redirectTo) router.push(redirectTo);
            } catch (e) {
              setError(e instanceof Error ? e.message : "মুছা যায়নি");
            }
          });
        }}
      >
        <Trash2 className="size-4" strokeWidth={1.75} />
        মুছুন
      </Button>
      {error && <span className="text-xs text-destructive">{error}</span>}
    </div>
  );
}

export function AdminCategoryList({ categories }: { categories: AdminTreeCategory[] }) {
  const [expanded, setExpanded] = useState<Set<string>>(
    () => new Set(categories.filter((c) => !c.parentId).map((c) => c.id))
  );
  const [busyId, setBusyId] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const tree = useMemo(() => buildCategoryTree(categories), [categories]);

  if (categories.length === 0) {
    return (
      <p className="rounded-xl border bg-card p-8 text-center text-sm text-muted-foreground">
        এখনো কোনো ক্যাটাগরি নেই
      </p>
    );
  }

  function toggleExpanded(id: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function renderNode(node: CategoryNode, depth: number) {
    const c = node as AdminTreeCategory;
    const children = tree.childrenOf.get(c.id) ?? [];
    const hasChildren = children.length > 0;
    const isOpen = expanded.has(c.id);
    const canDelete = c.childCount === 0 && c.productCountAll === 0;

    return (
      <li key={c.id}>
        <div
          className={cn(
            "flex flex-wrap items-center gap-2 rounded-lg border bg-card px-3 py-2",
            !c.isActive && "opacity-60"
          )}
          style={{ marginLeft: depth * 18 }}
        >
          {hasChildren ? (
            <button
              type="button"
              onClick={() => toggleExpanded(c.id)}
              aria-label={isOpen ? "গুটিয়ে নিন" : "খুলুন"}
              aria-expanded={isOpen}
              className="flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted"
            >
              {isOpen ? (
                <ChevronDown className="size-4" strokeWidth={1.8} />
              ) : (
                <ChevronRight className="size-4" strokeWidth={1.8} />
              )}
            </button>
          ) : (
            <span className="size-7 shrink-0" aria-hidden />
          )}

          {c.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={c.imageUrl} alt="" className="size-8 shrink-0 rounded-md object-cover" />
          ) : (
            <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
              <ImageIcon className="size-4" strokeWidth={1.75} />
            </span>
          )}

          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">
              {c.name}
              {!c.isActive && (
                <Badge variant="secondary" className="ml-2 text-[10px]">
                  নিষ্ক্রিয়
                </Badge>
              )}
              {hasChildren && (
                <Badge variant="outline" className="ml-2 text-[10px]">
                  প্যারেন্ট
                </Badge>
              )}
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {c.productCount} প্রোডাক্ট • {c.childCount} সাব-ক্যাটাগরি • {c.attributeCount} অ্যাট্রিবিউট
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1">
            <Button asChild variant="ghost" size="sm">
              <Link href={`/admin/categories/${c.id}`}>
                <Plus className="size-4" strokeWidth={1.75} />
                অ্যাট্রিবিউট
              </Link>
            </Button>
            <Button asChild variant="ghost" size="sm">
              <Link href={`/admin/categories/${c.id}`}>
                <Pencil className="size-4" strokeWidth={1.75} />
                এডিট
              </Link>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busyId === c.id}
              onClick={() => {
                setBusyId(c.id);
                startTransition(async () => {
                  try {
                    await toggleCategoryActiveAction(c.id, !c.isActive);
                  } finally {
                    setBusyId(null);
                  }
                });
              }}
            >
              {c.isActive ? "নিষ্ক্রিয় করুন" : "চালু করুন"}
            </Button>
            <DeleteCategoryButton
              id={c.id}
              disabled={!canDelete}
              reason={
                c.childCount > 0
                  ? "প্রথমে সাব-ক্যাটাগরি মুছুন"
                  : "প্রোডাক্ট থাকায় মুছা যাবে না"
              }
            />
          </div>
        </div>

        {hasChildren && isOpen && (
          <ul className="mt-1.5 space-y-1.5">{children.map((child) => renderNode(child, depth + 1))}</ul>
        )}
      </li>
    );
  }

  const ids = new Set(categories.map((c) => c.id));
  const roots = categories.filter((c) => !c.parentId || !ids.has(c.parentId));

  return <ul className="space-y-1.5">{roots.map((root) => renderNode(root, 0))}</ul>;
}
