"use server";

import { revalidatePath } from "next/cache";
import { requireAdminOrStaff } from "@/lib/permissions";
import {
  createCategoryRecord,
  updateCategoryRecord,
  setCategoryActiveRecord,
  deleteCategoryRecord,
  saveCategoryAttributeRecord,
  deleteCategoryAttributeRecord,
  logCategoryAudit,
  invalidateCategoryCaches,
  type AttributeInput,
  type AttributeOptionInput,
} from "@/lib/category-service";

export type AdminCategoryState = {
  errors?: Record<string, string[]>;
  message?: string;
};

function readCheckbox(formData: FormData, name: string, fallback = false) {
  const all = formData.getAll(name);
  if (all.length === 0) return fallback;
  const last = String(all[all.length - 1]);
  return last === "true" || last === "on" || last === "1";
}

function readCategoryInput(formData: FormData) {
  return {
    name: String(formData.get("name") ?? ""),
    slug: String(formData.get("slug") ?? "").trim() || null,
    description: String(formData.get("description") ?? "").trim() || null,
    imageUrl: String(formData.get("imageUrl") ?? "").trim() || null,
    parentId: String(formData.get("parentId") ?? "").trim() || null,
    sortOrder: Number(formData.get("sortOrder") ?? 0) || 0,
    isActive: readCheckbox(formData, "isActive", true),
  };
}

function fieldError(message: string, field = "name"): AdminCategoryState {
  return { errors: { [field]: [message] }, message };
}

function revalidateCategoryPages() {
  revalidatePath("/admin/categories");
  revalidatePath("/");
}

export async function createCategoryAction(
  _prevState: AdminCategoryState,
  formData: FormData
): Promise<AdminCategoryState> {
  const adminId = await requireAdminOrStaff("categories");
  try {
    const category = await createCategoryRecord(readCategoryInput(formData));
    await logCategoryAudit(adminId, "CREATE", category.id, {
      name: category.name,
      slug: category.slug,
    });
    revalidateCategoryPages();
    return { message: "ক্যাটাগরি তৈরি হয়েছে" };
  } catch (error) {
    return fieldError(error instanceof Error ? error.message : "ক্যাটাগরি তৈরি করা যায়নি");
  }
}

export async function updateCategoryAction(
  id: string,
  _prevState: AdminCategoryState,
  formData: FormData
): Promise<AdminCategoryState> {
  const adminId = await requireAdminOrStaff("categories");
  try {
    const category = await updateCategoryRecord(id, readCategoryInput(formData));
    await logCategoryAudit(adminId, "UPDATE", id, {
      name: category.name,
      slug: category.slug,
      isActive: category.isActive,
    });
    revalidateCategoryPages();
    revalidatePath(`/admin/categories/${id}`);
    return { message: "ক্যাটাগরি আপডেট হয়েছে" };
  } catch (error) {
    return fieldError(error instanceof Error ? error.message : "ক্যাটাগরি আপডেট করা যায়নি");
  }
}

export async function toggleCategoryActiveAction(id: string, isActive: boolean) {
  const adminId = await requireAdminOrStaff("categories");
  await setCategoryActiveRecord(id, isActive);
  await logCategoryAudit(adminId, "UPDATE", id, { isActive });
  invalidateCategoryCaches();
  revalidateCategoryPages();
  revalidatePath(`/admin/categories/${id}`);
}

export async function deleteCategoryAction(id: string) {
  const adminId = await requireAdminOrStaff("categories");
  await deleteCategoryRecord(id);
  await logCategoryAudit(adminId, "DELETE", id);
  invalidateCategoryCaches();
  revalidateCategoryPages();
}

export async function saveAttributeAction(
  categoryId: string,
  _prevState: AdminCategoryState,
  formData: FormData
): Promise<AdminCategoryState> {
  const adminId = await requireAdminOrStaff("categories");
  const attributeId = String(formData.get("attributeId") ?? "").trim() || null;

  let options: AttributeOptionInput[] = [];
  try {
    const parsed = JSON.parse(String(formData.get("options") ?? "[]"));
    if (Array.isArray(parsed)) options = parsed as AttributeOptionInput[];
  } catch {
    return fieldError("অপশনের ডেটা সঠিক নয়", "options");
  }

  let validationConfig: unknown = undefined;
  const rawConfig = String(formData.get("validationConfig") ?? "").trim();
  if (rawConfig && rawConfig !== "{}") {
    try {
      validationConfig = JSON.parse(rawConfig);
    } catch {
      return fieldError("ভ্যালিডেশন কনফিগ সঠিক JSON নয়", "validationConfig");
    }
  }

  const input: AttributeInput = {
    name: String(formData.get("name") ?? "").trim() || null,
    displayName: String(formData.get("displayName") ?? ""),
    inputType: String(formData.get("inputType") ?? "TEXT"),
    isRequired: readCheckbox(formData, "isRequired", false),
    isFilterable: readCheckbox(formData, "isFilterable", false),
    isVisible: readCheckbox(formData, "isVisible", true),
    defaultValue: String(formData.get("defaultValue") ?? "").trim() || null,
    validationConfig,
    sortOrder: Number(formData.get("sortOrder") ?? 0) || 0,
    options,
  };

  try {
    const attribute = await saveCategoryAttributeRecord(categoryId, attributeId, input);
    await logCategoryAudit(adminId, attributeId ? "UPDATE" : "CREATE", attribute.id, {
      categoryId,
      attribute: attribute.displayName,
    });
    revalidatePath(`/admin/categories/${categoryId}`);
    revalidatePath("/admin/categories");
    return {
      message: attributeId ? "অ্যাট্রিবিউট আপডেট হয়েছে" : "অ্যাট্রিবিউট যোগ হয়েছে",
    };
  } catch (error) {
    return fieldError(
      error instanceof Error ? error.message : "অ্যাট্রিবিউট সেভ করা যায়নি",
      "displayName"
    );
  }
}

export async function deleteAttributeAction(categoryId: string, attributeId: string) {
  const adminId = await requireAdminOrStaff("categories");
  await deleteCategoryAttributeRecord(attributeId);
  await logCategoryAudit(adminId, "DELETE", attributeId, { categoryId });
  revalidatePath(`/admin/categories/${categoryId}`);
  revalidatePath("/admin/categories");
}
