// ক্যাটাগরি ও অ্যাট্রিবিউটের ডেটা-লেয়ার: ক্যাশড রিড, মিউটেশন, সার্কুলার চেক ও ক্যাশ ইনভ্যালিডেশন।
// API রুট ও সার্ভার অ্যাকশন — দুটোই এই ফাংশনগুলো ব্যবহার করে।

import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { invalidateCache, CACHE_TTL, cached } from "@/lib/cache";
import { slugify } from "@/lib/format";
import { buildCategoryTree, categoryPath, descendantIds, type CategoryNode } from "@/lib/category-tree";
import { ATTRIBUTE_INPUT_TYPES, isAttributeInputType, readValidationConfig } from "@/lib/attributes";

export class CategoryServiceError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.name = "CategoryServiceError";
    this.status = status;
  }
}

export type CategoryRecord = CategoryNode & {
  isActive: boolean;
  imageUrl: string | null;
  description: string | null;
};

const CATEGORY_SELECT = {
  id: true,
  name: true,
  slug: true,
  parentId: true,
  sortOrder: true,
  isActive: true,
  imageUrl: true,
  description: true,
} as const;

/** সব ক্যাটাগরি (inactive সহ) — ক্যাশড */
export async function getAllCategories(): Promise<CategoryRecord[]> {
  return cached("categories:all", CACHE_TTL, () =>
    prisma.category.findMany({
      select: CATEGORY_SELECT,
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    })
  );
}

/** inactive ক্যাটাগরি ও তার সব বংশধর বাদ দিয়ে শুধু চালু ক্যাটাগরি */
export function filterActiveCategories(all: CategoryRecord[]): CategoryRecord[] {
  const byId = new Map(all.map((c) => [c.id, c]));
  const memo = new Map<string, boolean>();
  const isVisible = (id: string, seen = new Set<string>()): boolean => {
    if (memo.has(id)) return memo.get(id)!;
    const node = byId.get(id);
    if (!node || !node.isActive || seen.has(id)) return false;
    seen.add(id);
    const result = node.parentId && byId.has(node.parentId) ? isVisible(node.parentId, seen) : true;
    memo.set(id, result);
    return result;
  };
  return all.filter((c) => isVisible(c.id));
}

/** নতুন প্রোডাক্ট/সিলেক্টরে শুধু চালু ক্যাটাগরি — ক্যাশড */
export async function getActiveCategories(): Promise<CategoryRecord[]> {
  const all = await getAllCategories();
  return filterActiveCategories(all);
}

export type CategoryTreeNode = CategoryRecord & {
  children: CategoryTreeNode[];
  isLeaf: boolean;
};

/** ফ্ল্যাট লিস্ট → নেস্টেড ট্রি (children sortOrder তারপর নাম অনুযায়ী) */
export function buildNestedTree(list: CategoryRecord[]): CategoryTreeNode[] {
  const { childrenOf } = buildCategoryTree(list);
  // parentId যেগুলোর প্যারেন্ট লিস্টে নেই সেগুলো রুট হিসেবে দেখাও
  const ids = new Set(list.map((c) => c.id));
  const roots = list.filter((c) => !c.parentId || !ids.has(c.parentId)).map((c) => c.id);
  const seen = new Set<string>();
  const walk = (id: string): CategoryTreeNode => {
    seen.add(id);
    const children = (childrenOf.get(id) ?? [])
      .filter((child) => !seen.has(child.id))
      .map((child) => walk(child.id));
    const node = list.find((c) => c.id === id)!;
    return { ...node, children, isLeaf: children.length === 0 };
  };
  return roots.map(walk);
}

/** ক্যাটাগরির পথ (রুট → ক্যাটাগরি) */
export async function getCategoryPath(id: string): Promise<CategoryRecord[]> {
  const all = await getAllCategories();
  return categoryPath(buildCategoryTree(all), id) as CategoryRecord[];
}

/** admin mutation-এর পর সব ক্যাটাগরি-সংক্রান্ত ক্যাশ ফাঁকা করে */
export function invalidateCategoryCaches(): void {
  invalidateCache("categories");
  // স্টোরফ্রন্টের পুরোনো ক্যাশ (data.ts) — কী "category-tree"
  invalidateCache("category-tree");
}

export type CategoryInput = {
  name: string;
  slug?: string | null;
  description?: string | null;
  imageUrl?: string | null;
  parentId?: string | null;
  sortOrder?: number;
  isActive?: boolean;
};

function cleanOptionalText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function parseSortOrder(value: unknown): number {
  if (value === undefined || value === null || value === "") return 0;
  const num = Number(value);
  if (!Number.isFinite(num)) throw new CategoryServiceError("sortOrder একটি সংখ্যা হতে হবে");
  return Math.trunc(num);
}

async function assertValidParent(categoryId: string | null, parentId: string | null) {
  if (!parentId) return;
  if (categoryId && parentId === categoryId) {
    throw new CategoryServiceError("একটি ক্যাটাগরি নিজের প্যারেন্ট হতে পারবে না");
  }
  const all = await prisma.category.findMany({ select: { id: true, parentId: true } });
  const byId = new Map(all.map((c) => [c.id, c]));
  if (!byId.has(parentId)) {
    throw new CategoryServiceError("প্যারেন্ট ক্যাটাগরি খুঁজে পাওয়া যায়নি", 404);
  }
  // প্যারেন্ট থেকে উপরে হেঁটে গিয়ে categoryId-তে ফিরে এলে সার্কুলার
  if (categoryId) {
    let current: string | null = parentId;
    const seen = new Set<string>();
    while (current && !seen.has(current)) {
      if (current === categoryId) {
        throw new CategoryServiceError("সার্কুলার সম্পর্ক তৈরি হবে — এই প্যারেন্ট নির্বাচন করা যাবে না");
      }
      seen.add(current);
      current = byId.get(current)?.parentId ?? null;
    }
  }
}

async function resolveSlug(name: string, requested: string | null | undefined, excludeId: string | null) {
  const explicit = cleanOptionalText(requested);
  const base = slugify(explicit ?? name);
  if (explicit) {
    const taken = await prisma.category.findFirst({
      where: { slug: base, ...(excludeId ? { id: { not: excludeId } } : {}) },
      select: { id: true },
    });
    if (taken) throw new CategoryServiceError("এই স্লাগ আগে থেকেই আছে", 409);
    return base;
  }
  let slug = base;
  let counter = 1;
  // eslint-disable-next-line no-await-in-loop
  while (
    await prisma.category.findFirst({
      where: { slug, ...(excludeId ? { id: { not: excludeId } } : {}) },
      select: { id: true },
    })
  ) {
    slug = `${base}-${++counter}`;
  }
  return slug;
}

export async function createCategoryRecord(input: CategoryInput) {
  const name = String(input.name ?? "").trim();
  if (name.length < 2) throw new CategoryServiceError("ক্যাটাগরির নাম কমপক্ষে ২ অক্ষরের হতে হবে");
  if (name.length > 120) throw new CategoryServiceError("ক্যাটাগরির নাম সর্বোচ্চ ১২০ অক্ষরের হতে পারে");
  const parentId = cleanOptionalText(input.parentId);
  await assertValidParent(null, parentId);
  const slug = await resolveSlug(name, input.slug, null);

  const category = await prisma.category.create({
    data: {
      name,
      slug,
      description: cleanOptionalText(input.description),
      imageUrl: cleanOptionalText(input.imageUrl),
      parentId,
      sortOrder: parseSortOrder(input.sortOrder),
      isActive: input.isActive === undefined ? true : Boolean(input.isActive),
    },
  });
  invalidateCategoryCaches();
  return category;
}

export async function updateCategoryRecord(id: string, input: Partial<CategoryInput>) {
  const existing = await prisma.category.findUnique({ where: { id } });
  if (!existing) throw new CategoryServiceError("ক্যাটাগরি খুঁজে পাওয়া যায়নি", 404);

  const data: {
    name?: string;
    slug?: string;
    description?: string | null;
    imageUrl?: string | null;
    parentId?: string | null;
    sortOrder?: number;
    isActive?: boolean;
  } = {};

  if (input.name !== undefined) {
    const name = String(input.name).trim();
    if (name.length < 2) throw new CategoryServiceError("ক্যাটাগরির নাম কমপক্ষে ২ অক্ষরের হতে হবে");
    if (name.length > 120) throw new CategoryServiceError("ক্যাটাগরির নাম সর্বোচ্চ ১২০ অক্ষরের হতে পারে");
    data.name = name;
  }
  if (input.parentId !== undefined) {
    const parentId = cleanOptionalText(input.parentId);
    await assertValidParent(id, parentId);
    data.parentId = parentId;
  }
  if (input.slug !== undefined) {
    const requested = cleanOptionalText(input.slug);
    if (requested) {
      const base = slugify(requested);
      data.slug =
        base === existing.slug
          ? existing.slug
          : await resolveSlug(existing.name, base, id);
    }
  }
  if (input.description !== undefined) data.description = cleanOptionalText(input.description);
  if (input.imageUrl !== undefined) data.imageUrl = cleanOptionalText(input.imageUrl);
  if (input.sortOrder !== undefined) data.sortOrder = parseSortOrder(input.sortOrder);
  if (input.isActive !== undefined) data.isActive = Boolean(input.isActive);

  const category = await prisma.category.update({ where: { id }, data });
  invalidateCategoryCaches();
  return category;
}

export async function setCategoryActiveRecord(id: string, isActive: boolean) {
  const existing = await prisma.category.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw new CategoryServiceError("ক্যাটাগরি খুঁজে পাওয়া যায়নি", 404);
  const category = await prisma.category.update({ where: { id }, data: { isActive } });
  invalidateCategoryCaches();
  return category;
}

export async function deleteCategoryRecord(id: string) {
  const existing = await prisma.category.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw new CategoryServiceError("ক্যাটাগরি খুঁজে পাওয়া যায়নি", 404);

  const [childCount, productCount] = await Promise.all([
    prisma.category.count({ where: { parentId: id } }),
    // soft-deleted প্রোডাক্টও FK ধরে রাখে — তাই deletedAt ফিল্টার ছাড়া গণনা
    prisma.product.count({ where: { categoryId: id } }),
  ]);
  if (childCount > 0) {
    throw new CategoryServiceError("প্রথমে সাব-ক্যাটাগরিগুলো মুছুন", 409);
  }
  if (productCount > 0) {
    throw new CategoryServiceError("প্রথমে এই ক্যাটাগরির প্রোডাক্টগুলো সরান", 409);
  }
  await prisma.category.delete({ where: { id } });
  invalidateCategoryCaches();
}

export async function logCategoryAudit(
  adminId: string,
  action: string,
  entityId: string | null,
  details?: Record<string, unknown>
) {
  await prisma.auditLog.create({
    data: {
      adminId,
      action,
      entity: "CATEGORY",
      entityId: entityId ?? null,
      details: (details as object) ?? undefined,
    },
  });
}

// ===== অ্যাট্রিবিউট ম্যানেজমেন্ট =====

export type AttributeOptionInput = { id?: string | null; label: string; value: string; sortOrder?: number };

export type AttributeInput = {
  name?: string | null;
  displayName?: string;
  inputType?: string;
  isRequired?: boolean;
  isFilterable?: boolean;
  isVisible?: boolean;
  defaultValue?: string | null;
  validationConfig?: unknown;
  sortOrder?: number;
  options?: AttributeOptionInput[];
};

const OPTION_TYPES = new Set(["DROPDOWN", "MULTI_SELECT"]);

function normalizeAttributeName(raw: string | null | undefined, displayName: string) {
  const source = (raw ?? "").trim() || displayName;
  const name = source
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 60);
  return name || `attr_${Date.now().toString(36)}`;
}

function normalizeOptions(raw: AttributeOptionInput[] | undefined): AttributeOptionInput[] {
  if (!Array.isArray(raw)) return [];
  const out: AttributeOptionInput[] = [];
  const seenValues = new Set<string>();
  raw.forEach((option, index) => {
    const label = String(option?.label ?? "").trim();
    const value = String(option?.value ?? label).trim();
    if (!label || !value) return;
    if (seenValues.has(value.toLowerCase())) {
      throw new CategoryServiceError(`অপশনের মান একই হতে পারবে না: ${value}`);
    }
    seenValues.add(value.toLowerCase());
    out.push({
      id: cleanOptionalText(option.id),
      label,
      value,
      sortOrder: option.sortOrder != null && Number.isFinite(Number(option.sortOrder)) ? Math.trunc(Number(option.sortOrder)) : index,
    });
  });
  return out;
}

function validateValidationConfig(raw: unknown): Record<string, unknown> | undefined {
  if (raw === undefined || raw === null || raw === "") return undefined;
  let cfg: unknown = raw;
  if (typeof raw === "string") {
    try {
      cfg = JSON.parse(raw);
    } catch {
      throw new CategoryServiceError("validationConfig সঠিক JSON নয়");
    }
  }
  if (!cfg || typeof cfg !== "object" || Array.isArray(cfg)) {
    throw new CategoryServiceError("validationConfig একটি অবজেক্ট হতে হবে");
  }
  const parsed = readValidationConfig(cfg);
  if (parsed.pattern) {
    try {
      new RegExp(parsed.pattern);
    } catch {
      throw new CategoryServiceError("validationConfig.pattern সঠিক regex নয়");
    }
  }
  const out: Record<string, unknown> = {};
  if (parsed.min != null) out.min = parsed.min;
  if (parsed.max != null) out.max = parsed.max;
  if (parsed.minLength != null) out.minLength = parsed.minLength;
  if (parsed.maxLength != null) out.maxLength = parsed.maxLength;
  if (parsed.pattern) out.pattern = parsed.pattern;
  if (parsed.units?.length) out.units = parsed.units;
  return Object.keys(out).length ? out : undefined;
}

function assertAttributeShape(input: AttributeInput) {
  const displayName = String(input.displayName ?? "").trim();
  if (displayName.length < 2) throw new CategoryServiceError("অ্যাট্রিবিউটের নাম কমপক্ষে ২ অক্ষরের হতে হবে");
  const inputType = String(input.inputType ?? "TEXT").toUpperCase();
  if (!isAttributeInputType(inputType) || !ATTRIBUTE_INPUT_TYPES.includes(inputType)) {
    throw new CategoryServiceError("সঠিক ইনপুট টাইপ নির্বাচন করুন");
  }
  const options = normalizeOptions(input.options);
  if (OPTION_TYPES.has(inputType) && options.length === 0) {
    throw new CategoryServiceError("ড্রপডাউন/মাল্টি-সিলেক্টে অন্তত একটি অপশন দিতে হবে");
  }
  return { displayName, inputType, options };
}

export async function saveCategoryAttributeRecord(
  categoryId: string,
  attributeId: string | null,
  input: AttributeInput
) {
  const category = await prisma.category.findUnique({ where: { id: categoryId }, select: { id: true } });
  if (!category) throw new CategoryServiceError("ক্যাটাগরি খুঁজে পাওয়া যায়নি", 404);

  const { displayName, inputType, options } = assertAttributeShape(input);
  const validationConfig = validateValidationConfig(input.validationConfig);

  let existing = null;
  if (attributeId) {
    existing = await prisma.categoryAttribute.findUnique({ where: { id: attributeId } });
    if (!existing || existing.categoryId !== categoryId) {
      throw new CategoryServiceError("অ্যাট্রিবিউট খুঁজে পাওয়া যায়নি", 404);
    }
  }

  const name = normalizeAttributeName(
    input.name ?? existing?.name,
    existing ? existing.displayName : displayName
  );
  if (!input.name && existing) {
    // নাম না বদলালে আগের মেশিন নামই থাকুক
  }

  const baseData = {
    displayName,
    inputType,
    isRequired: Boolean(input.isRequired),
    isFilterable: Boolean(input.isFilterable),
    isVisible: input.isVisible === undefined ? existing?.isVisible ?? true : Boolean(input.isVisible),
    defaultValue: cleanOptionalText(input.defaultValue),
    validationConfig: validationConfig ? (validationConfig as Prisma.InputJsonValue) : Prisma.DbNull,
    sortOrder: parseSortOrder(input.sortOrder ?? existing?.sortOrder ?? 0),
  };

  // একই ক্যাটাগরিতে একই মেশিন নাম থাকলে unique ভাঙবে — আগেই আলাদা নাম দিন
  const duplicate = await prisma.categoryAttribute.findFirst({
    where: {
      categoryId,
      name,
      ...(attributeId ? { id: { not: attributeId } } : {}),
    },
    select: { id: true },
  });
  if (duplicate) {
    throw new CategoryServiceError("এই নামে এই ক্যাটাগরিতে আগে থেকেই একটি অ্যাট্রিবিউট আছে", 409);
  }

  const result = await prisma.$transaction(async (tx) => {
    let saved;
    if (existing) {
      saved = await tx.categoryAttribute.update({
        where: { id: existing.id },
        data: { ...baseData, name },
      });
    } else {
      saved = await tx.categoryAttribute.create({
        data: { ...baseData, name, categoryId },
      });
    }

    const keepIds = options.map((o) => o.id).filter((id): id is string => Boolean(id));
    // বাদ পড়া অপশন মুছে দিই (ProductAttributeValue.optionId SetNull হবে, value অক্ষত থাকবে)
    await tx.attributeOption.deleteMany({
      where: {
        attributeId: saved.id,
        ...(keepIds.length ? { id: { notIn: keepIds } } : {}),
      },
    });
    for (const option of options) {
      if (option.id) {
        await tx.attributeOption.updateMany({
          where: { id: option.id, attributeId: saved.id },
          data: { label: option.label, value: option.value, sortOrder: option.sortOrder ?? 0 },
        });
      } else {
        await tx.attributeOption.create({
          data: {
            attributeId: saved.id,
            label: option.label,
            value: option.value,
            sortOrder: option.sortOrder ?? 0,
          },
        });
      }
    }
    return tx.categoryAttribute.findUnique({
      where: { id: saved.id },
      include: { options: { orderBy: [{ sortOrder: "asc" }, { label: "asc" }] } },
    });
  });

  invalidateCategoryCaches();
  return result!;
}

export async function deleteCategoryAttributeRecord(attributeId: string) {
  const existing = await prisma.categoryAttribute.findUnique({ where: { id: attributeId }, select: { id: true } });
  if (!existing) throw new CategoryServiceError("অ্যাট্রিবিউট খুঁজে পাওয়া যায়নি", 404);
  await prisma.categoryAttribute.delete({ where: { id: attributeId } });
  invalidateCategoryCaches();
}

/** একটি ক্যাটাগরির অ্যাট্রিবিউট + অপশন (সেলার ফর্ম/API-এর জন্য) */
export async function getCategoryAttributes(categoryId: string, includeHidden = false) {
  return prisma.categoryAttribute.findMany({
    where: { categoryId, ...(includeHidden ? {} : { isVisible: true }) },
    include: { options: { orderBy: [{ sortOrder: "asc" }, { label: "asc" }] } },
    orderBy: [{ sortOrder: "asc" }, { displayName: "asc" }],
  });
}

/** পূর্ণ বংশধর তালিকা (স্টোরফ্রন্ট ফিল্টার ইত্যাদির জন্য) */
export async function getDescendantCategoryIds(id: string): Promise<string[]> {
  const all = await getAllCategories();
  const tree = buildCategoryTree(all);
  return descendantIds(tree, id);
}
