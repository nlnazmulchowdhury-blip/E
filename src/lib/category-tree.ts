// ক্যাটাগরি গাছ (parent → children) নিয়ে ক্লায়েন্ট ও সার্ভার — দুই জায়গায়ই ব্যবহৃত ছোট হেল্পার।
// সেলার প্রোডাক্ট ফর্মের ধাপে ধাপে ক্যাটাগরি বাছাই এবং স্টোরফ্রন্টের ডেসেন্ড্যান্ট ফিল্টার এখানেই।

export type CategoryNode = {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
  sortOrder?: number;
};

export type CategoryTree = {
  byId: Map<string, CategoryNode>;
  childrenOf: Map<string | null, CategoryNode[]>;
};

const collator = new Intl.Collator("bn", { numeric: true, sensitivity: "base" });

/** প্লেইন লিস্ট → parent/children ম্যাপ (প্রতিটি লেভেলে sortOrder তারপর নাম অনুযায়ী সাজানো) */
export function buildCategoryTree(nodes: CategoryNode[]): CategoryTree {
  const byId = new Map<string, CategoryNode>();
  const childrenOf = new Map<string | null, CategoryNode[]>();

  for (const node of nodes) {
    byId.set(node.id, node);
  }
  for (const node of nodes) {
    // অর্পিত parentId-এর parent না থাকলে (ডেটা অসংগতি) তাকে রুট ধরা হয়
    const parentKey = node.parentId && byId.has(node.parentId) ? node.parentId : null;
    const list = childrenOf.get(parentKey) ?? [];
    list.push(node);
    childrenOf.set(parentKey, list);
  }
  for (const list of childrenOf.values()) {
    list.sort(
      (a, b) =>
        (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || collator.compare(a.name, b.name)
    );
  }
  return { byId, childrenOf };
}

/** রুট থেকে node পর্যন্ত পথ: [root, ..., node] */
export function categoryPath(tree: CategoryTree, id: string | null | undefined): CategoryNode[] {
  const path: CategoryNode[] = [];
  const seen = new Set<string>();
  let current = id ? tree.byId.get(id) : undefined;
  while (current && !seen.has(current.id)) {
    seen.add(current.id);
    path.unshift(current);
    // parentId অসংগত হলে পথ থামিয়ে দিই
    current =
      current.parentId && tree.byId.has(current.parentId)
        ? tree.byId.get(current.parentId)
        : undefined;
  }
  return path;
}

/** node-এর সব বংশধর (নিজে ছাড়া) — স্টোরফ্রন্টে প্যারেন্ট ক্যাটাগরিতে প্রোডাক্ট দেখাতে */
export function descendantIds(tree: CategoryTree, id: string): string[] {
  const out: string[] = [];
  const stack = [...(tree.childrenOf.get(id) ?? [])];
  const seen = new Set<string>([id]);
  while (stack.length) {
    const node = stack.pop()!;
    if (seen.has(node.id)) continue;
    seen.add(node.id);
    out.push(node.id);
    stack.push(...(tree.childrenOf.get(node.id) ?? []));
  }
  return out;
}

/** ক্যাটাগরি পিকার ও ক্যাটাগরি পেজের হেডারে দেখানো "পথ": Electronics › ... › Smartphone */
export function categoryPathLabel(tree: CategoryTree, id: string | null | undefined): string {
  return categoryPath(tree, id)
    .map((n) => n.name)
    .join(" › ");
}
