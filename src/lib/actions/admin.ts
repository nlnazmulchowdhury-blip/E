"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { invalidateCache } from "@/lib/cache";
import { hashPassword } from "@/lib/password";
import { categorySchema, productSchema, couponSchema, bannerSchema, siteSettingsSchema, sellerPanelSettingsSchema, paymentSetupSchema, staffSchema, staffPermissionsSchema } from "@/lib/validation";
import { SELLER_PANEL_MODULES } from "@/lib/seller-panel";
import { slugify, formatBDT } from "@/lib/format";
import { stockOf } from "@/lib/inventory";
import { COMMISSION_SETTING_KEY, SITE_SETTING_KEYS } from "@/lib/site-settings";
import {
  DELIVERY_COURIERS_KEY,
  getDeliveryCouriers,
  invalidateDeliveryCouriersCache,
} from "@/lib/delivery-couriers";
import { type DeliveryCourier } from "@/lib/shipping";
import { syncProductToGorse } from "@/lib/gorse";
import { deleteCloudinaryImagesByUrl } from "@/lib/cloudinary";
import { updateOrderStatus } from "@/lib/actions/orders";
import { type OrderStatus } from "@/lib/order-status";
import { requireAdminOrStaff } from "@/lib/permissions";
import { type StaffPermission } from "@/lib/staff-permissions";
import { z } from "zod";

export type AdminState = {
  errors?: Record<string, string[]>;
  message?: string;
};

// perm দিলে STAFF-এর সেই পারমিশন লাগবে; না দিলে শুধু ADMIN
async function requireAdmin(perm?: StaffPermission) {
  return requireAdminOrStaff(perm);
}

// অ্যাডমিনের প্রতিটি কার্যক্রম AuditLog-এ জমা থাকে
async function logAudit(
  adminId: string,
  action: string,
  entity: string,
  entityId?: string,
  details?: unknown
) {
  await prisma.auditLog.create({
    data: { adminId, action, entity, entityId: entityId ?? null, details: (details as object) ?? undefined },
  });
}

export async function createCategory(
  _prevState: AdminState,
  formData: FormData
): Promise<AdminState> {
  const adminId = await requireAdmin("categories");

  const parsed = categorySchema.safeParse({
    name: formData.get("name"),
    description: formData.get("description"),
    parentId: formData.get("parentId"),
  });

  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors, message: "ফর্মে ভুল আছে" };
  }

  const { name, description, parentId } = parsed.data;
  const slug = slugify(name);

  const exists = await prisma.category.findUnique({ where: { slug } });
  if (exists) {
    return { errors: { name: ["এই নামে ক্যাটাগরি আগে থেকেই আছে"] } };
  }

  const category = await prisma.category.create({
    data: {
      name,
      slug,
      description: description || null,
      parentId: parentId || null,
    },
  });

  await logAudit(adminId, "CREATE", "CATEGORY", category.id, { name, slug });

  invalidateCache("categories");
  revalidatePath("/admin/categories");
  revalidatePath("/");
  return { message: "ক্যাটাগরি তৈরি হয়েছে" };
}

export async function deleteCategory(id: string) {
  const adminId = await requireAdmin("categories");

  const childCount = await prisma.category.count({ where: { parentId: id } });
  if (childCount > 0) {
    throw new Error("প্রথমে সাব-ক্যাটাগরিগুলো মুছুন");
  }

  // প্রোডাক্ট থাকা অবস্থায় ডিলিট করলে FK (Restrict) এরর হয় — আগেই আটকাই
  const productCount = await prisma.product.count({ where: { categoryId: id } });
  if (productCount > 0) {
    throw new Error("প্রথমে এই ক্যাটাগরির প্রোডাক্টগুলো সরান");
  }

  await prisma.category.delete({ where: { id } });
  await logAudit(adminId, "DELETE", "CATEGORY", id);

  invalidateCache("categories");
  revalidatePath("/admin/categories");
  revalidatePath("/");
}

export async function approveProduct(id: string) {
  const adminId = await requireAdmin("products");
  const product = await prisma.product.findUnique({
    where: { id },
    include: { category: true },
  });
  await prisma.product.update({
    where: { id },
    data: { status: "APPROVED" },
  });
  if (product) {
    void syncProductToGorse({
      id: product.id,
      title: product.title,
      slug: product.slug,
      categoryId: product.categoryId,
      category: { slug: product.category.slug },
      createdAt: product.createdAt,
      price: product.price,
    });
  }
  await logAudit(adminId, "APPROVE", "PRODUCT", id);
  revalidatePath("/admin/products");
  revalidatePath("/admin/sellers", "layout");
  revalidatePath("/");
}

export async function rejectProduct(id: string) {
  const adminId = await requireAdmin("products");
  await prisma.product.update({
    where: { id },
    data: { status: "REJECTED" },
  });
  await logAudit(adminId, "REJECT", "PRODUCT", id);
  revalidatePath("/admin/products");
  revalidatePath("/admin/sellers", "layout");
}

export async function setProductStatus(id: string, status: "APPROVED" | "REJECTED" | "INACTIVE") {
  const adminId = await requireAdmin("products");
  await prisma.product.update({ where: { id }, data: { status } });
  await logAudit(adminId, "STATUS_CHANGE", "PRODUCT", id, { status });
  revalidatePath("/admin/products");
  revalidatePath("/admin/sellers", "layout");
}

export async function getAdminProductsPage(page = 1, pageSize = 20) {
  await requireAdmin("products");
  const skip = (page - 1) * pageSize;
  const [products, total] = await Promise.all([
    prisma.product.findMany({
      where: { deletedAt: null },
      include: {
        category: true,
        images: { orderBy: { position: "asc" } },
        inventory: true,
      },
      orderBy: { createdAt: "desc" },
      skip,
      take: pageSize,
    }),
    prisma.product.count({ where: { deletedAt: null } }),
  ]);
  return {
    rows: products.map((p) => ({
      id: p.id,
      title: p.title,
      image: p.images[0]?.url ?? "/placeholder.svg",
      category: p.category.name,
      price: formatBDT(p.price),
      stock: stockOf(p.inventory),
      status: p.status,
    })),
    total,
    hasMore: skip + products.length < total,
  };
}

// ===== সেলার ম্যানেজমেন্ট =====

async function notifySeller(userId: string, title: string, message: string) {
  await prisma.notification.create({ data: { userId, title, message } });
}

export async function approveSeller(id: string) {
  const adminId = await requireAdmin("sellers");
  const profile = await prisma.sellerProfile.findUnique({
    where: { id },
    include: { shop: true, user: { select: { role: true } } },
  });
  if (!profile) throw new Error("সেলার খুঁজে পাওয়া যায়নি");
  // ইতিমধ্যে অনুমোদিত — ডাবল ক্লিক/ফর্ম রি-সাবমিটে যেন আবার নোটিফিকেশন না যায়
  if (profile.status === "APPROVED" && !profile.deletedAt) return;

  // নতুন সেলার গ্লোবাল ডিফল্ট কমিশন হারে শুরু করে
  const setting = await prisma.siteSetting.findUnique({
    where: { key: COMMISSION_SETTING_KEY },
  });
  const defaultRate =
    typeof setting?.value === "number" ? Number(setting.value) : 5;

  // অনুমোদন মানে: প্রোফাইল APPROVED + ইউজারের রোল SELLER
  await prisma.$transaction([
    prisma.sellerProfile.update({
      where: { id },
      data: { status: "APPROVED", verifiedAt: new Date(), commissionRate: defaultRate },
    }),
    // ডুয়াল রোল: ইতিমধ্যে অ্যাডমিন/স্টাফ হলে রোল ওভাররাইট হবে না (সেলার অ্যাক্সেস প্রোফাইল থেকে আসে)
    prisma.user.updateMany({ where: { id: profile.userId, role: { notIn: ["ADMIN", "STAFF"] } }, data: { role: "SELLER" } }),
  ]);

  await logAudit(adminId, "APPROVE", "SELLER", id, { shopName: profile.shop?.name });
  await notifySeller(
    profile.userId,
    "শপ অনুমোদিত হয়েছে",
    `আপনার শপ "${profile.shop?.name ?? "নতুন শপ"}" অনুমোদিত হয়েছে — এখন সেলার প্যানেল থেকে প্রোডাক্ট যোগ করতে পারবেন।`
  );
  revalidatePath("/admin/sellers");
  revalidatePath(`/admin/sellers/${id}`);
}

export async function rejectSeller(id: string, reason: string) {
  const adminId = await requireAdmin("sellers");
  const trimmedReason = reason.trim();
  if (trimmedReason.length < 5) throw new Error("বাতিলের কারণ দিন (কমপক্ষে ৫ অক্ষর)");
  if (trimmedReason.length > 500) throw new Error("বাতিলের কারণ সর্বোচ্চ ৫০০ অক্ষর হতে পারবে");

  const profile = await prisma.sellerProfile.findUnique({ where: { id } });
  if (!profile) throw new Error("সেলার খুঁজে পাওয়া যায়নি");
  // ইতিমধ্যে বাতিল — আবার নোটিফিকেশন/অডিট লগ যেন না হয়
  if (profile.status === "REJECTED") return;

  await prisma.sellerProfile.update({
    where: { id },
    data: { status: "REJECTED", rejectionReason: trimmedReason },
  });
  await logAudit(adminId, "REJECT", "SELLER", id, { reason: trimmedReason });
  await notifySeller(
    profile.userId,
    "শপের আবেদন বাতিল হয়েছে",
    `দুঃখিত, আপনার শপের আবেদনটি বাতিল করা হয়েছে। কারণ: ${trimmedReason} তথ্য ঠিক করে আবার আবেদন করতে পারবেন।`
  );
  revalidatePath("/admin/sellers");
  revalidatePath(`/admin/sellers/${id}`);
}

export async function suspendSeller(id: string) {
  const adminId = await requireAdmin("sellers");
  const profile = await prisma.sellerProfile.findUnique({ where: { id } });
  if (!profile) throw new Error("সেলার খুঁজে পাওয়া যায়নি");

  await prisma.sellerProfile.update({ where: { id }, data: { status: "SUSPENDED" } });
  await logAudit(adminId, "STATUS_CHANGE", "SELLER", id, { status: "SUSPENDED" });
  await notifySeller(
    profile.userId,
    "শপ সাময়িকভাবে স্থগিত",
    "আপনার শপ সাময়িকভাবে স্থগিত করা হয়েছে। বিস্তারিত জানতে সাপোর্টে যোগাযোগ করুন।"
  );
  revalidatePath("/admin/sellers");
  revalidatePath(`/admin/sellers/${id}`);
}

export async function reactivateSeller(id: string) {
  const adminId = await requireAdmin("sellers");
  const profile = await prisma.sellerProfile.findUnique({ where: { id }, include: { user: { select: { role: true } } } });
  if (!profile) throw new Error("সেলার খুঁজে পাওয়া যায়নি");
  // ইতিমধ্যে চালু — আবার নোটিফিকেশন যেন না যায়
  if (profile.status === "APPROVED" && !profile.deletedAt) return;

  await prisma.$transaction([
    prisma.sellerProfile.update({
      where: { id },
      data: { status: "APPROVED", verifiedAt: new Date(), deletedAt: null },
    }),
    // ডুয়াল রোল: ইতিমধ্যে অ্যাডমিন/স্টাফ হলে রোল ওভাররাইট হবে না (সেলার অ্যাক্সেস প্রোফাইল থেকে আসে)
    prisma.user.updateMany({ where: { id: profile.userId, role: { notIn: ["ADMIN", "STAFF"] } }, data: { role: "SELLER" } }),
  ]);

  await logAudit(adminId, "STATUS_CHANGE", "SELLER", id, { status: "APPROVED" });
  await notifySeller(
    profile.userId,
    "শপ পুনরায় চালু হয়েছে",
    "আপনার শপ আবার সক্রিয় করা হয়েছে — সেলার প্যানেলে স্বাগতম।"
  );
  revalidatePath("/admin/sellers");
  revalidatePath(`/admin/sellers/${id}`);
}

// Soft delete — অর্ডার/লেনদেন/কমিশন রেকর্ড অক্ষত থাকে, শুধু সেলার প্যানেল বন্ধ হয়
export async function deleteSeller(id: string) {
  const adminId = await requireAdmin("sellers");
  const profile = await prisma.sellerProfile.findUnique({
    where: { id },
    include: { shop: true },
  });
  if (!profile) throw new Error("সেলার খুঁজে পাওয়া যায়নি");
  if (profile.deletedAt) throw new Error("এই সেলার ইতিমধ্যে ডিলিট করা হয়েছে");

  await prisma.sellerProfile.update({
    where: { id },
    data: { deletedAt: new Date(), status: "SUSPENDED" },
  });

  await logAudit(adminId, "DELETE", "SELLER", id, {
    shopName: profile.shop?.name,
    softDelete: true,
  });
  revalidatePath("/admin/sellers");
  revalidatePath(`/admin/sellers/${id}`);
}

// ===== কাস্টমার ম্যানেজমেন্ট =====

export async function suspendCustomer(id: string) {
  const adminId = await requireAdmin("customers");
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) throw new Error("কাস্টমার খুঁজে পাওয়া যায়নি");

  await prisma.user.update({ where: { id }, data: { status: "SUSPENDED" } });
  await logAudit(adminId, "STATUS_CHANGE", "CUSTOMER", id, { status: "SUSPENDED" });
  revalidatePath("/admin/customers");
}

export async function reactivateCustomer(id: string) {
  const adminId = await requireAdmin("customers");
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) throw new Error("কাস্টমার খুঁজে পাওয়া যায়নি");

  await prisma.user.update({ where: { id }, data: { status: "ACTIVE" } });
  await logAudit(adminId, "STATUS_CHANGE", "CUSTOMER", id, { status: "ACTIVE" });
  revalidatePath("/admin/customers");
}

// ===== উইথড্র ম্যানেজমেন্ট =====

export async function approveWithdrawal(id: string) {
  const adminId = await requireAdmin("withdrawals");
  const w = await prisma.withdrawal.findUnique({ where: { id } });
  if (!w) throw new Error("উইথড্র রিকোয়েস্ট খুঁজে পাওয়া যায়নি");
  if (w.status !== "PENDING") throw new Error("এই রিকোয়েস্ট ইতিমধ্যে প্রসেস করা হয়েছে");

  await prisma.$transaction([
    prisma.withdrawal.update({
      where: { id },
      data: { status: "PAID", processedAt: new Date() },
    }),
    prisma.transaction.create({
      data: {
        reference: `wdr-${id}`,
        type: "WITHDRAWAL",
        amount: Number(w.amount),
        method: w.method,
        status: "COMPLETED",
        description: "সেলার পেআউট",
        sellerId: w.sellerId,
      },
    }),
  ]);

  await logAudit(adminId, "APPROVE", "WITHDRAWAL", id, { amount: Number(w.amount) });
  revalidatePath("/admin/withdrawals");
}

export async function rejectWithdrawal(id: string) {
  const adminId = await requireAdmin("withdrawals");
  const w = await prisma.withdrawal.findUnique({ where: { id } });
  if (!w) throw new Error("উইথড্র রিকোয়েস্ট খুঁজে পাওয়া যায়নি");
  if (w.status !== "PENDING") throw new Error("এই রিকোয়েস্ট ইতিমধ্যে প্রসেস করা হয়েছে");

  // বাতিল হলে রিজার্ভ করা টাকা সেলারের ব্যালেন্সে ফেরত যায়
  await prisma.$transaction([
    prisma.withdrawal.update({
      where: { id },
      data: { status: "REJECTED", processedAt: new Date() },
    }),
    prisma.sellerProfile.update({
      where: { id: w.sellerId },
      data: { balance: { increment: Number(w.amount) } },
    }),
  ]);

  await logAudit(adminId, "REJECT", "WITHDRAWAL", id, { amount: Number(w.amount) });
  revalidatePath("/admin/withdrawals");
}

export async function createProduct(
  _prevState: AdminState,
  formData: FormData
): Promise<AdminState> {
  const adminId = await requireAdmin("products");

  const parsed = productSchema.safeParse({
    title: formData.get("title"),
    description: formData.get("description"),
    price: formData.get("price"),
    compareAtPrice: formData.get("compareAtPrice") || "",
    weight: formData.get("weight") || "",
    categoryId: formData.get("categoryId"),
    stock: formData.get("stock"),
    imageUrls: formData.get("imageUrls"),
    isFlashSale: formData.get("isFlashSale") || undefined,
    flashSalePrice: formData.get("flashSalePrice") || "",
    status: formData.get("status") ?? "APPROVED",
  });

  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors, message: "ফর্মে ভুল আছে" };
  }

  const d = parsed.data;

  const category = await prisma.category.findUnique({ where: { id: d.categoryId } });
  if (!category) {
    return { errors: { categoryId: ["ক্যাটাগরি খুঁজে পাওয়া যায়নি"] } };
  }

  let slug = slugify(d.title);
  if (await prisma.product.findUnique({ where: { slug } })) {
    slug = `${slug}-${crypto.randomUUID().slice(0, 6)}`;
  }

  const imageUrls = d.imageUrls
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);

  const product = await prisma.product.create({
    data: {
      title: d.title,
      slug,
      description: d.description,
      price: d.price,
      compareAtPrice: typeof d.compareAtPrice === "number" ? d.compareAtPrice : null,
      weight: typeof d.weight === "number" ? d.weight : null,
      status: d.status,
      isFlashSale: !!d.isFlashSale,
      flashSalePrice:
        d.isFlashSale && typeof d.flashSalePrice === "number" ? d.flashSalePrice : null,
      categoryId: d.categoryId,
      sellerId: null,
      inventory: { create: { stock: d.stock } },
      images: { create: imageUrls.map((url, i) => ({ url, position: i })) },
    },
  });

  if (d.status === "APPROVED") {
    void syncProductToGorse({
      id: product.id,
      title: d.title,
      slug,
      categoryId: d.categoryId,
      category: { slug: category.slug },
      createdAt: product.createdAt,
      price: d.price,
    });
  }

  await logAudit(adminId, "CREATE", "PRODUCT", product.id, { title: d.title, slug });

  revalidatePath("/admin/products");
  revalidatePath("/");
  revalidatePath(`/categories/${category.slug}`);
  return { message: "প্রোডাক্ট তৈরি হয়েছে" };
}

export async function updateProduct(
  id: string,
  _prevState: AdminState,
  formData: FormData
): Promise<AdminState> {
  const adminId = await requireAdmin("products");

  const parsed = productSchema.safeParse({
    title: formData.get("title"),
    description: formData.get("description"),
    price: formData.get("price"),
    compareAtPrice: formData.get("compareAtPrice") || "",
    weight: formData.get("weight") || "",
    categoryId: formData.get("categoryId"),
    stock: formData.get("stock"),
    imageUrls: formData.get("imageUrls"),
    isFlashSale: formData.get("isFlashSale") || undefined,
    flashSalePrice: formData.get("flashSalePrice") || "",
    status: formData.get("status") ?? "APPROVED",
  });

  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors, message: "ফর্মে ভুল আছে" };
  }

  const d = parsed.data;

  const existing = await prisma.product.findUnique({ where: { id } });
  if (!existing || existing.deletedAt) {
    return { errors: { title: ["প্রোডাক্ট খুঁজে পাওয়া যায়নি"] } };
  }

  const category = await prisma.category.findUnique({ where: { id: d.categoryId } });
  if (!category) {
    return { errors: { categoryId: ["ক্যাটাগরি খুঁজে পাওয়া যায়নি"] } };
  }

  let slug = existing.slug;
  if (d.title !== existing.title) {
    slug = slugify(d.title);
    const slugTaken = await prisma.product.findFirst({
      where: { slug, id: { not: id } },
    });
    if (slugTaken) {
      slug = `${slug}-${crypto.randomUUID().slice(0, 6)}`;
    }
  }

  const imageUrls = d.imageUrls
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);

  await prisma.product.update({
    where: { id },
    data: {
      title: d.title,
      slug,
      description: d.description,
      price: d.price,
      compareAtPrice: typeof d.compareAtPrice === "number" ? d.compareAtPrice : null,
      weight: typeof d.weight === "number" ? d.weight : null,
      status: d.status,
      isFlashSale: !!d.isFlashSale,
      flashSalePrice:
        d.isFlashSale && typeof d.flashSalePrice === "number" ? d.flashSalePrice : null,
      categoryId: d.categoryId,
    },
  });

  // বেস ইনভেন্টরি রো (variantId = null) — findFirst দিয়ে id ধরে আপডেট
  const baseInventory = await prisma.inventory.findFirst({
    where: { productId: id, variantId: null },
  });
  if (baseInventory) {
    await prisma.inventory.update({
      where: { id: baseInventory.id },
      data: { stock: d.stock },
    });
  }

  // প্রোডাক্ট থেকে সরানো ছবিগুলোর Cloudinary ফাইল মুছে দিই
  const oldImages = await prisma.productImage.findMany({
    where: { productId: id },
    select: { url: true },
  });
  const nextImageSet = new Set(imageUrls);
  await deleteCloudinaryImagesByUrl(
    oldImages.map((img) => img.url).filter((url) => !nextImageSet.has(url))
  );

  await prisma.productImage.deleteMany({ where: { productId: id } });
  await prisma.productImage.createMany({
    data: imageUrls.map((url, i) => ({ url, position: i, productId: id })),
  });

  if (d.status === "APPROVED") {
    void syncProductToGorse({
      id,
      title: d.title,
      slug,
      categoryId: d.categoryId,
      category: { slug: category.slug },
      createdAt: existing.createdAt,
      price: d.price,
    });
  }

  await logAudit(adminId, "UPDATE", "PRODUCT", id, { title: d.title, slug });

  revalidatePath("/admin/products");
  revalidatePath(`/admin/products/${id}/edit`);
  revalidatePath("/");
  revalidatePath(`/categories/${category.slug}`);
  return { message: "প্রোডাক্ট আপডেট হয়েছে" };
}

export async function deleteProduct(id: string) {
  const adminId = await requireAdmin("products");

  const existing = await prisma.product.findUnique({ where: { id } });
  if (!existing || existing.deletedAt) {
    throw new Error("প্রোডাক্ট খুঁজে পাওয়া যায়নি");
  }

  // সফট ডিলিট — পুরোনো অর্ডারের হিস্ট্রি/আর্থিক রেকর্ড অক্ষত থাকে
  await prisma.product.update({
    where: { id },
    data: { deletedAt: new Date(), status: "INACTIVE" },
  });
  await logAudit(adminId, "DELETE", "PRODUCT", id, { title: existing.title });

  revalidatePath("/admin/products");
  revalidatePath("/admin/sellers", "layout");
  revalidatePath("/");
}

// ===== কুপন ম্যানেজমেন্ট =====

type CouponInput = z.infer<typeof couponSchema>;

function parseCoupon(formData: FormData) {
  return couponSchema.safeParse({
    code: formData.get("code"),
    type: formData.get("type"),
    value: formData.get("value"),
    minOrderAmount: formData.get("minOrderAmount"),
    maxUses: formData.get("maxUses"),
    startsAt: formData.get("startsAt"),
    endsAt: formData.get("endsAt"),
    isActive: formData.get("isActive"),
  });
}

function toCouponData(d: CouponInput) {
  return {
    code: d.code.toUpperCase(),
    type: d.type,
    value: d.value,
    minOrderAmount: d.minOrderAmount ?? null,
    maxUses: d.maxUses ?? null,
    startsAt: d.startsAt ? new Date(d.startsAt) : null,
    endsAt: d.endsAt ? new Date(d.endsAt) : null,
    isActive: d.isActive === "on",
  };
}

function isUniqueViolation(e: unknown) {
  return (
    e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002"
  );
}

export async function createCoupon(
  _prevState: AdminState,
  formData: FormData
): Promise<AdminState> {
  const adminId = await requireAdmin("coupons");

  const parsed = parseCoupon(formData);
  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors, message: "ফর্মে ভুল আছে" };
  }

  try {
    const coupon = await prisma.coupon.create({ data: toCouponData(parsed.data) });
    await logAudit(adminId, "CREATE", "COUPON", coupon.id, { code: coupon.code });
  } catch (e) {
    if (isUniqueViolation(e)) {
      return { errors: { code: ["এই কোডের কুপন আগে থেকেই আছে"] } };
    }
    throw e;
  }

  revalidatePath("/admin/coupons");
  return { message: "কুপন তৈরি হয়েছে" };
}

export async function updateCoupon(
  id: string,
  _prevState: AdminState,
  formData: FormData
): Promise<AdminState> {
  const adminId = await requireAdmin("coupons");

  const parsed = parseCoupon(formData);
  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors, message: "ফর্মে ভুল আছে" };
  }

  try {
    const coupon = await prisma.coupon.update({
      where: { id },
      data: toCouponData(parsed.data),
    });
    await logAudit(adminId, "UPDATE", "COUPON", coupon.id, { code: coupon.code });
  } catch (e) {
    if (isUniqueViolation(e)) {
      return { errors: { code: ["এই কোডের কুপন আগে থেকেই আছে"] } };
    }
    throw e;
  }

  revalidatePath("/admin/coupons");
  return { message: "কুপন আপডেট হয়েছে" };
}

export async function toggleCoupon(id: string) {
  const adminId = await requireAdmin("coupons");
  const coupon = await prisma.coupon.findUnique({ where: { id } });
  if (!coupon) throw new Error("কুপন খুঁজে পাওয়া যায়নি");

  const isActive = !coupon.isActive;
  await prisma.coupon.update({ where: { id }, data: { isActive } });
  await logAudit(adminId, "STATUS_CHANGE", "COUPON", id, { isActive });
  revalidatePath("/admin/coupons");
}

export async function deleteCoupon(id: string) {
  const adminId = await requireAdmin("coupons");
  // Order.couponCode স্ট্রিং-স্ন্যাপশট — কুপন মুছলে পুরোনো অর্ডার অক্ষত থাকে
  await prisma.coupon.delete({ where: { id } });
  await logAudit(adminId, "DELETE", "COUPON", id);
  revalidatePath("/admin/coupons");
}

// ===== কমিশন ও পেআউট নিয়ন্ত্রণ =====

const commissionRateSchema = z
  .number({ message: "সঠিক হার দিন" })
  .min(0, "হার ০-এর কম হতে পারে না")
  .max(100, "হার ১০০-এর বেশি হতে পারে না");

function parseRate(v: FormDataEntryValue | null) {
  const raw = typeof v === "string" ? v.trim() : "";
  // খালি ইনপুটে Number("") = 0 — আগে সেটাই বৈধ ০% হিসেবে সেভ হয়ে যেত
  if (raw === "") return commissionRateSchema.safeParse(Number.NaN);
  return commissionRateSchema.safeParse(Number(raw));
}

// গ্লোবাল ডিফল্ট কমিশন — নতুন অনুমোদিত সেলারে এই হার প্রযোজ্য হয়
export async function updateDefaultCommission(
  _prevState: AdminState,
  formData: FormData
): Promise<AdminState> {
  const adminId = await requireAdmin("commission");
  const parsed = parseRate(formData.get("rate"));
  if (!parsed.success) {
    return {
      errors: { rate: parsed.error.issues.map((i) => i.message) },
      message: "ফর্মে ভুল আছে",
    };
  }

  await prisma.siteSetting.upsert({
    where: { key: COMMISSION_SETTING_KEY },
    update: { value: parsed.data },
    create: { key: COMMISSION_SETTING_KEY, value: parsed.data },
  });
  await logAudit(adminId, "UPDATE", "SETTING", COMMISSION_SETTING_KEY, {
    rate: parsed.data,
  });

  invalidateCache("site-settings");
  revalidatePath("/admin/commission");
  return { message: "ডিফল্ট কমিশন হার আপডেট হয়েছে" };
}

export async function updateCommissionRate(
  sellerId: string,
  _prevState: AdminState,
  formData: FormData
): Promise<AdminState> {
  const adminId = await requireAdmin("commission");
  const parsed = parseRate(formData.get("rate"));
  if (!parsed.success) {
    return {
      errors: { rate: parsed.error.issues.map((i) => i.message) },
      message: "ফর্মে ভুল আছে",
    };
  }

  const seller = await prisma.sellerProfile.findUnique({ where: { id: sellerId } });
  if (!seller) {
    return { message: "সেলার খুঁজে পাওয়া যায়নি" };
  }

  await prisma.sellerProfile.update({
    where: { id: sellerId },
    data: { commissionRate: parsed.data },
  });
  await logAudit(adminId, "UPDATE", "COMMISSION", sellerId, {
    rate: parsed.data,
  });

  revalidatePath("/admin/commission");
  revalidatePath(`/admin/sellers/${sellerId}`);
  return { message: "কমিশন হার আপডেট হয়েছে" };
}

// ===== ডেলিভারি (শিপমেন্ট) নিয়ন্ত্রণ =====

const SHIPMENT_STATUSES = ["PENDING", "PICKED_UP", "IN_TRANSIT", "DELIVERED", "RETURNED"];
const SHIPMENT_PARTNERS = ["INHOUSE", "PATHOA", "STEADFAST", "REDX"];

export async function updateShipment(
  orderId: string,
  _prevState: AdminState,
  formData: FormData
): Promise<AdminState> {
  const adminId = await requireAdmin("orders");

  const partner = String(formData.get("partner") ?? "").trim();
  const trackingCode = String(formData.get("trackingCode") ?? "").trim();
  const status = String(formData.get("status") ?? "").trim();

  if (!SHIPMENT_STATUSES.includes(status)) {
    return { errors: { status: ["অবৈধ শিপমেন্ট স্ট্যাটাস"] } };
  }
  if (partner && !SHIPMENT_PARTNERS.includes(partner)) {
    return { errors: { partner: ["অবৈধ ডেলিভারি পার্টনার"] } };
  }

  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) return { message: "অর্ডার খুঁজে পাওয়া যায়নি" };

  await prisma.shipment.update({
    where: { orderId },
    data: {
      partner: partner || null,
      trackingCode: trackingCode || null,
      status,
      shippedAt: status === "IN_TRANSIT" ? new Date() : undefined,
      deliveredAt: status === "DELIVERED" ? new Date() : undefined,
    },
  });
  await logAudit(adminId, "UPDATE", "SHIPMENT", orderId, {
    partner,
    trackingCode,
    status,
  });

  revalidatePath("/admin/orders");
  return { message: "শিপমেন্ট আপডেট হয়েছে" };
}

// ===== রিটার্ন ও রিফান্ড নিয়ন্ত্রণ =====

export async function decideReturnRequest(
  requestId: string,
  _prevState: AdminState,
  formData: FormData
): Promise<AdminState> {
  const adminId = await requireAdmin("returns");

  const decision = String(formData.get("decision") ?? "").trim();
  const note = String(formData.get("adminNote") ?? "").trim();

  const request = await prisma.returnRequest.findUnique({
    where: { id: requestId },
    include: { order: true },
  });
  if (!request) return { message: "রিটার্ন রিকোয়েস্ট খুঁজে পাওয়া যায়নি" };
  if (request.status !== "REQUESTED") {
    return { message: "এই রিকোয়েস্ট ইতিমধ্যে প্রসেস করা হয়েছে" };
  }

  if (decision === "REJECTED") {
    await prisma.returnRequest.update({
      where: { id: requestId },
      data: { status: "REJECTED", adminNote: note || null, processedAt: new Date() },
    });
    await logAudit(adminId, "REJECT", "RETURN", requestId, {
      orderId: request.orderId,
      note,
    });
    revalidatePath("/admin/returns");
    return { message: "রিটার্ন রিকোয়েস্ট বাতিল করা হয়েছে" };
  }

  if (decision !== "APPROVED") {
    return { errors: { decision: ["সিদ্ধান্ত নির্বাচন করুন"] } };
  }

  // রিটার্ন তখনই প্রসেস হয় যখন অর্ডার পাঠানো বা ডেলিভার হয়েছে
  const fromStatus = request.order.status as OrderStatus;
  if (fromStatus !== "SHIPPED" && fromStatus !== "DELIVERED") {
    return { message: "এই অর্ডারের অবস্থায় রিটার্ন প্রসেস করা যায় না" };
  }

  const refundRaw = formData.get("refundAmount");
  const refundAmount = refundRaw ? Number(refundRaw) : 0;
  if (Number.isNaN(refundAmount) || refundAmount < 0) {
    return { errors: { refundAmount: ["সঠিক রিফান্ড পরিমাণ দিন"] } };
  }

  const item = await prisma.orderItem.findUnique({ where: { id: request.orderItemId } });
  if (!item) return { message: "অর্ডার আইটেম খুঁজে পাওয়া যায়নি" };
  const itemTotal = Number(item.price) * item.quantity;
  if (refundAmount > itemTotal) {
    return {
      errors: { refundAmount: [`সর্বোচ্চ ${formatBDT(itemTotal)} রিফান্ড করা যাবে`] },
    };
  }

  // বিদ্যমান স্ট্যাটাস-ফ্লোই ব্যবহার হয় (ডুপ্লিকেট লজিক নয়):
  // RETURNED হলে সেলারের আয় রিভার্স হয়, REFUNDED হলে প্যারেন্ট/পেমেন্ট রিফান্ড হয়
  await updateOrderStatus(request.orderId, "RETURNED");
  if (refundAmount > 0) {
    await updateOrderStatus(request.orderId, "REFUNDED");

    // প্যারেন্ট পুরো REFUNDED হলে recomputeParent-ই রিফান্ড লেজার লেখে;
    // আংশিক হলে সাব-অর্ডার লেভেলে সঠিক পরিমাণের লেজার লেখা হয়
    const sub = await prisma.order.findUnique({
      where: { id: request.orderId },
      select: { parentId: true, orderNumber: true },
    });
    if (sub?.parentId) {
      const parent = await prisma.order.findUnique({
        where: { id: sub.parentId },
        select: { status: true },
      });
      if (parent?.status !== "REFUNDED") {
        await prisma.transaction.create({
          data: {
            reference: `ref-${sub.orderNumber}`,
            type: "REFUND",
            amount: refundAmount,
            method: "INHOUSE",
            status: "COMPLETED",
            description: `Return ${requestId} — ${request.order.orderNumber}`,
            orderId: request.orderId,
            userId: request.userId,
          },
        });
      }
    }
  }

  await prisma.returnRequest.update({
    where: { id: requestId },
    data: {
      status: refundAmount > 0 ? "REFUNDED" : "APPROVED",
      refundAmount: refundAmount || null,
      adminNote: note || null,
      processedAt: new Date(),
    },
  });
  await logAudit(adminId, "APPROVE", "RETURN", requestId, {
    orderId: request.orderId,
    refundAmount,
    note,
  });

  revalidatePath("/admin/returns");
  revalidatePath("/admin/orders");
  return { message: "রিটার্ন অনুমোদিত হয়েছে" };
}

export async function decideReturnAppeal(
  _prevState: AdminState,
  formData: FormData
): Promise<AdminState> {
  const adminId = await requireAdmin("returns");
  const requestId = String(formData.get("requestId") ?? "").trim();
  const decision = String(formData.get("decision") ?? "").trim();
  const note = String(formData.get("adminNote") ?? "").trim();

  if (!requestId) return { message: "রিটার্ন রিকোয়েস্ট খুঁজে পাওয়া যায়নি" };
  if (!["CUSTOMER", "SELLER", "50_50"].includes(decision)) {
    return { errors: { decision: ["সিদ্ধান্ত নির্বাচন করুন"] } };
  }

  const request = await prisma.returnRequest.findUnique({
    where: { id: requestId },
    include: { order: true, orderItem: true },
  });
  if (!request) return { message: "রিটার্ন রিকোয়েস্ট খুঁজে পাওয়া যায়নি" };
  if (!request.appealed) return { message: "এই রিকোয়েস্টে কোনো আপিল নেই" };
  if (request.adminDecision) return { message: "এই আপিলের সিদ্ধান্ত আগেই দেওয়া হয়েছে" };

  const itemTotal = Number(request.orderItem.price) * request.orderItem.quantity;
  const refundAmount =
    decision === "CUSTOMER" ? itemTotal : decision === "50_50" ? Math.round(itemTotal / 2) : null;

  await prisma.returnRequest.update({
    where: { id: requestId },
    data: {
      adminDecision: decision,
      adminNote: note || null,
      refundAmount,
      status: decision === "SELLER" ? "REJECTED" : "REFUNDED",
      processedAt: new Date(),
    },
  });

  await logAudit(adminId, "UPDATE", "RETURN_APPEAL", requestId, {
    orderId: request.orderId,
    decision,
    refundAmount,
    note,
  });

  revalidatePath("/admin/returns");
  revalidatePath("/seller/returns");
  revalidatePath(`/seller/returns/${requestId}`);
  revalidatePath("/account/orders");
  return {
    message:
      decision === "CUSTOMER"
        ? "কাস্টমারের পক্ষে সিদ্ধান্ত — সম্পূর্ণ রিফান্ড অনুমোদিত"
        : decision === "50_50"
          ? "৫০-৫০ সিদ্ধান্ত — অর্ধেক রিফান্ড অনুমোদিত"
          : "সেলারের পক্ষে সিদ্ধান্ত — আপিল বাতিল",
  };
}

// ===== ব্যানার ম্যানেজমেন্ট =====

function parseBannerForm(formData: FormData) {
  return bannerSchema.safeParse({
    title: formData.get("title") || "",
    subtitle: formData.get("subtitle") || "",
    imageUrl: formData.get("imageUrl"),
    linkUrl: formData.get("linkUrl") || "",
    position: formData.get("position"),
    sortOrder: formData.get("sortOrder") || "0",
    isActive: formData.get("isActive") || undefined,
  });
}

function bannerData(d: z.infer<typeof bannerSchema>, isActive: boolean) {
  return {
    title: d.title ? d.title : null,
    subtitle: d.subtitle ? d.subtitle : null,
    imageUrl: d.imageUrl,
    linkUrl: d.linkUrl ? d.linkUrl : null,
    position: d.position,
    sortOrder: d.sortOrder,
    isActive,
  };
}

export async function createBanner(
  _prevState: AdminState,
  formData: FormData
): Promise<AdminState> {
  const adminId = await requireAdmin("banners");

  const parsed = parseBannerForm(formData);
  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors, message: "ফর্মে ভুল আছে" };
  }

  const banner = await prisma.banner.create({
    data: bannerData(parsed.data, !!parsed.data.isActive),
  });
  await logAudit(adminId, "CREATE", "BANNER", banner.id, {
    position: banner.position,
    title: banner.title,
  });

  invalidateCache("banners");
  revalidatePath("/admin/banners");
  revalidatePath("/admin/banners/all");
  revalidatePath("/");
  return { message: "ব্যানার তৈরি হয়েছে" };
}

export async function updateBanner(
  id: string,
  _prevState: AdminState,
  formData: FormData
): Promise<AdminState> {
  const adminId = await requireAdmin("banners");

  const existing = await prisma.banner.findUnique({ where: { id } });
  if (!existing) {
    return { errors: { imageUrl: ["ব্যানার খুঁজে পাওয়া যায়নি"] } };
  }

  const parsed = parseBannerForm(formData);
  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors, message: "ফর্মে ভুল আছে" };
  }

  await prisma.banner.update({
    where: { id },
    data: bannerData(parsed.data, !!parsed.data.isActive),
  });
  // ব্যানারের ছবি বদলালে আগের Cloudinary ছবিটি মুছে দিই
  if (existing.imageUrl && existing.imageUrl !== parsed.data.imageUrl) {
    await deleteCloudinaryImagesByUrl([existing.imageUrl]);
  }
  await logAudit(adminId, "UPDATE", "BANNER", id, {
    position: parsed.data.position,
    title: parsed.data.title || null,
  });

  invalidateCache("banners");
  revalidatePath("/admin/banners");
  revalidatePath("/admin/banners/all");
  revalidatePath("/");
  return { message: "ব্যানার আপডেট হয়েছে" };
}

export async function toggleBanner(id: string) {
  const adminId = await requireAdmin("banners");

  const existing = await prisma.banner.findUnique({ where: { id } });
  if (!existing) throw new Error("ব্যানার খুঁজে পাওয়া যায়নি");

  const next = !existing.isActive;
  await prisma.banner.update({ where: { id }, data: { isActive: next } });
  await logAudit(adminId, "UPDATE", "BANNER", id, { isActive: next });

  invalidateCache("banners");
  revalidatePath("/admin/banners");
  revalidatePath("/admin/banners/all");
  revalidatePath("/");
}

export async function deleteBanner(id: string) {
  const adminId = await requireAdmin("banners");

  const existing = await prisma.banner.findUnique({ where: { id } });
  if (!existing) throw new Error("ব্যানার খুঁজে পাওয়া যায়নি");

  // ব্যানারের কোনো অর্ডার/আর্থিক রেকর্ড থাকে না — হার্ড ডিলিট নিরাপদ
  await prisma.banner.delete({ where: { id } });
  await deleteCloudinaryImagesByUrl([existing.imageUrl]);
  await logAudit(adminId, "DELETE", "BANNER", id, { title: existing.title });

  invalidateCache("banners");
  revalidatePath("/admin/banners");
  revalidatePath("/admin/banners/all");
  revalidatePath("/");
}

// ===== ওয়েবসাইট সেটিংস =====

export async function saveSiteSettings(
  _prevState: AdminState,
  formData: FormData
): Promise<AdminState> {
  const adminId = await requireAdmin();

  const parsed = siteSettingsSchema.safeParse({
    siteName: formData.get("siteName"),
    siteTagline: formData.get("siteTagline") || "",
    supportPhone: formData.get("supportPhone") || "",
    supportEmail: formData.get("supportEmail") || "",
    orderPhone: formData.get("orderPhone") || "",
    announcement: formData.get("announcement") || "",
    showFlashSale: formData.get("showFlashSale") || undefined,
    showNewArrivals: formData.get("showNewArrivals") || undefined,
    showBestRated: formData.get("showBestRated") || undefined,
    footerTagline: formData.get("footerTagline") || "",
    footerHotline: formData.get("footerHotline") || "",
    footerEmail: formData.get("footerEmail") || "",
    footerAddress: formData.get("footerAddress") || "",
    footerPaymentMethods: formData.get("footerPaymentMethods") || "",
    footerCopyright: formData.get("footerCopyright") || "",
    footerShowQuickLinks: formData.get("footerShowQuickLinks") || undefined,
    footerShowCustomerService: formData.get("footerShowCustomerService") || undefined,
    footerShowContact: formData.get("footerShowContact") || undefined,
    footerShowPaymentMethods: formData.get("footerShowPaymentMethods") || undefined,
    paymentBkash: formData.get("paymentBkash") || undefined,
    paymentNagad: formData.get("paymentNagad") || undefined,
    paymentRocket: formData.get("paymentRocket") || undefined,
    paymentUpay: formData.get("paymentUpay") || undefined,
    paymentBank: formData.get("paymentBank") || undefined,
  });

  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors, message: "ফর্মে ভুল আছে" };
  }

  const d = parsed.data;
  const entries: [string, Prisma.InputJsonValue | Prisma.JsonNullValueInput][] = [
    [SITE_SETTING_KEYS.siteName, d.siteName],
    [SITE_SETTING_KEYS.siteTagline, d.siteTagline || Prisma.JsonNull],
    [SITE_SETTING_KEYS.supportPhone, d.supportPhone || Prisma.JsonNull],
    [SITE_SETTING_KEYS.supportEmail, d.supportEmail || Prisma.JsonNull],
    [SITE_SETTING_KEYS.orderPhone, d.orderPhone || Prisma.JsonNull],
    [SITE_SETTING_KEYS.announcement, d.announcement || Prisma.JsonNull],
    [SITE_SETTING_KEYS.showFlashSale, !!d.showFlashSale],
    [SITE_SETTING_KEYS.showNewArrivals, !!d.showNewArrivals],
    [SITE_SETTING_KEYS.showBestRated, !!d.showBestRated],
    [SITE_SETTING_KEYS.footerTagline, d.footerTagline || Prisma.JsonNull],
    [SITE_SETTING_KEYS.footerHotline, d.footerHotline || Prisma.JsonNull],
    [SITE_SETTING_KEYS.footerEmail, d.footerEmail || Prisma.JsonNull],
    [SITE_SETTING_KEYS.footerAddress, d.footerAddress || Prisma.JsonNull],
    [SITE_SETTING_KEYS.footerPaymentMethods, d.footerPaymentMethods || Prisma.JsonNull],
    [SITE_SETTING_KEYS.footerCopyright, d.footerCopyright || Prisma.JsonNull],
    [SITE_SETTING_KEYS.footerShowQuickLinks, !!d.footerShowQuickLinks],
    [SITE_SETTING_KEYS.footerShowCustomerService, !!d.footerShowCustomerService],
    [SITE_SETTING_KEYS.footerShowContact, !!d.footerShowContact],
    [SITE_SETTING_KEYS.footerShowPaymentMethods, !!d.footerShowPaymentMethods],
    [SITE_SETTING_KEYS.paymentBkash, !!d.paymentBkash],
    [SITE_SETTING_KEYS.paymentNagad, !!d.paymentNagad],
    [SITE_SETTING_KEYS.paymentRocket, !!d.paymentRocket],
    [SITE_SETTING_KEYS.paymentUpay, !!d.paymentUpay],
    [SITE_SETTING_KEYS.paymentBank, !!d.paymentBank],
  ];

  await prisma.$transaction(
    entries.map(([key, value]) =>
      prisma.siteSetting.upsert({
        where: { key },
        update: { value },
        create: { key, value },
      })
    )
  );
  await logAudit(adminId, "UPDATE", "SETTING", undefined, {
    keys: entries.map(([key]) => key),
  });

  invalidateCache("site-settings");
  revalidatePath("/admin/settings");
  revalidatePath("/");
  return { message: "সেটিংস সেভ হয়েছে" };
}

// ===== সেলার প্যানেল নিয়ন্ত্রণ (মেনু/ফিচার চালু-বন্ধ ও ডিফল্ট সেটিংস) =====

export async function saveSellerPanelSettings(
  _prevState: AdminState,
  formData: FormData
): Promise<AdminState> {
  const adminId = await requireAdmin("settings");

  const parsed = sellerPanelSettingsSchema.safeParse({
    announcement: formData.get("announcement") || "",
    autoApproveProducts: formData.get("autoApproveProducts") || undefined,
    minWithdrawal: formData.get("minWithdrawal"),
  });

  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors, message: "ফর্মে ভুল আছে" };
  }

  const d = parsed.data;
  const modules: Record<string, boolean> = {};
  for (const mod of SELLER_PANEL_MODULES) {
    modules[mod.key] = !!formData.get(`module_${mod.key}`);
  }

  const entries: [string, Prisma.InputJsonValue | Prisma.JsonNullValueInput][] = [
    [SITE_SETTING_KEYS.sellerPanelModules, modules],
    [SITE_SETTING_KEYS.sellerPanelAnnouncement, d.announcement || Prisma.JsonNull],
    [SITE_SETTING_KEYS.sellerPanelAutoApproveProducts, !!d.autoApproveProducts],
    [SITE_SETTING_KEYS.sellerPanelMinWithdrawal, d.minWithdrawal],
  ];

  await prisma.$transaction(
    entries.map(([key, value]) =>
      prisma.siteSetting.upsert({
        where: { key },
        update: { value },
        create: { key, value },
      })
    )
  );
  await logAudit(adminId, "UPDATE", "SETTING", undefined, {
    keys: entries.map(([key]) => key),
  });

  invalidateCache("site-settings");
  revalidatePath("/admin/seller-panel");
  revalidatePath("/seller", "layout");
  return { message: "সেলার প্যানেল সেটিংস সেভ হয়েছে" };
}

// ===== পেমেন্ট সেটআপ (প্ল্যাটফর্মের বিকাশ/নগদ/রকেট/উপায়/ব্যাংক বিবরণ) =====

export async function savePaymentSetup(
  _prevState: AdminState,
  formData: FormData
): Promise<AdminState> {
  const adminId = await requireAdmin("settings");

  const parsed = paymentSetupSchema.safeParse({
    bkashNumber: formData.get("bkashNumber") || "",
    nagadNumber: formData.get("nagadNumber") || "",
    rocketNumber: formData.get("rocketNumber") || "",
    upayNumber: formData.get("upayNumber") || "",
    bankName: formData.get("bankName") || "",
    bankAccountName: formData.get("bankAccountName") || "",
    bankAccountNo: formData.get("bankAccountNo") || "",
    epsMerchantId: formData.get("epsMerchantId") || "",
    epsStoreId: formData.get("epsStoreId") || "",
    epsUsername: formData.get("epsUsername") || "",
    epsPassword: formData.get("epsPassword") || "",
    epsHashKey: formData.get("epsHashKey") || "",
    epsBaseUrl: formData.get("epsBaseUrl") || "",
    epsLogo: formData.get("epsLogo") || "",
    codLogo: formData.get("codLogo") || "",
    bkashLogo: formData.get("bkashLogo") || "",
    nagadLogo: formData.get("nagadLogo") || "",
  });

  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors, message: "ফর্মে ভুল আছে" };
  }

  const d = parsed.data;

  // আগের লোগোগুলো মনে রাখি — বদলালে বা সরালে পুরোনো Cloudinary ছবি মুছে দেব
  const oldLogoRows = await prisma.siteSetting.findMany({
    where: {
      key: {
        in: [
          SITE_SETTING_KEYS.paymentLogoEps,
          SITE_SETTING_KEYS.paymentLogoCod,
          SITE_SETTING_KEYS.paymentLogoBkash,
          SITE_SETTING_KEYS.paymentLogoNagad,
        ],
      },
    },
  });
  const oldLogos = new Map(
    oldLogoRows.map((row) => [
      row.key,
      typeof row.value === "string" ? row.value : "",
    ])
  );

  const entries: [string, Prisma.InputJsonValue | Prisma.JsonNullValueInput][] = [
    [SITE_SETTING_KEYS.paymentBkashNumber, d.bkashNumber || Prisma.JsonNull],
    [SITE_SETTING_KEYS.paymentNagadNumber, d.nagadNumber || Prisma.JsonNull],
    [SITE_SETTING_KEYS.paymentRocketNumber, d.rocketNumber || Prisma.JsonNull],
    [SITE_SETTING_KEYS.paymentUpayNumber, d.upayNumber || Prisma.JsonNull],
    [SITE_SETTING_KEYS.paymentBankName, d.bankName || Prisma.JsonNull],
    [SITE_SETTING_KEYS.paymentBankAccountName, d.bankAccountName || Prisma.JsonNull],
    [SITE_SETTING_KEYS.paymentBankAccountNo, d.bankAccountNo || Prisma.JsonNull],
    [SITE_SETTING_KEYS.paymentEpsMerchantId, d.epsMerchantId || Prisma.JsonNull],
    [SITE_SETTING_KEYS.paymentEpsStoreId, d.epsStoreId || Prisma.JsonNull],
    [SITE_SETTING_KEYS.paymentEpsUsername, d.epsUsername || Prisma.JsonNull],
    [SITE_SETTING_KEYS.paymentEpsPassword, d.epsPassword || Prisma.JsonNull],
    [SITE_SETTING_KEYS.paymentEpsHashKey, d.epsHashKey || Prisma.JsonNull],
    [SITE_SETTING_KEYS.paymentEpsBaseUrl, d.epsBaseUrl || Prisma.JsonNull],
    [SITE_SETTING_KEYS.paymentLogoEps, d.epsLogo || Prisma.JsonNull],
    [SITE_SETTING_KEYS.paymentLogoCod, d.codLogo || Prisma.JsonNull],
    [SITE_SETTING_KEYS.paymentLogoBkash, d.bkashLogo || Prisma.JsonNull],
    [SITE_SETTING_KEYS.paymentLogoNagad, d.nagadLogo || Prisma.JsonNull],
  ];

  await prisma.$transaction(
    entries.map(([key, value]) =>
      prisma.siteSetting.upsert({
        where: { key },
        update: { value },
        create: { key, value },
      })
    )
  );

  // সরানো বা বদলানো লোগোর পুরোনো Cloudinary ছবি মুছে দিই
  const nextLogos: [string, string][] = [
    [SITE_SETTING_KEYS.paymentLogoEps, d.epsLogo ?? ""],
    [SITE_SETTING_KEYS.paymentLogoCod, d.codLogo ?? ""],
    [SITE_SETTING_KEYS.paymentLogoBkash, d.bkashLogo ?? ""],
    [SITE_SETTING_KEYS.paymentLogoNagad, d.nagadLogo ?? ""],
  ];
  const removedLogos = nextLogos
    .map(([key, next]) => {
      const old = oldLogos.get(key) ?? "";
      return old && old !== next ? old : null;
    })
    .filter((url): url is string => !!url);
  await deleteCloudinaryImagesByUrl(removedLogos);
  await logAudit(adminId, "UPDATE", "SETTING", undefined, {
    keys: entries.map(([key]) => key),
  });

  invalidateCache("site-settings");
  revalidatePath("/admin/payment-setup");
  revalidatePath("/");
  return { message: "পেমেন্ট সেটআপ সেভ হয়েছে" };
}

// ব্যানার স্লাইডার কত সেকেন্ড পর পর বদলাবে
export async function saveBannerInterval(
  _prevState: AdminState,
  formData: FormData
): Promise<AdminState> {
  const adminId = await requireAdmin("banners");

  const seconds = Number(formData.get("intervalSeconds"));
  if (!Number.isInteger(seconds) || seconds < 2 || seconds > 60) {
    return {
      errors: { intervalSeconds: ["২ থেকে ৬০ সেকেন্ডের মধ্যে পূর্ণসংখ্যা দিন"] },
      message: "ফর্মে ভুল আছে",
    };
  }

  await prisma.siteSetting.upsert({
    where: { key: SITE_SETTING_KEYS.bannerInterval },
    update: { value: seconds },
    create: { key: SITE_SETTING_KEYS.bannerInterval, value: seconds },
  });
  await logAudit(adminId, "UPDATE", "SETTING", undefined, {
    keys: [SITE_SETTING_KEYS.bannerInterval],
    seconds,
  });

  invalidateCache("site-settings");
  revalidatePath("/admin/banners");
  revalidatePath("/");
  return { message: "ব্যানারের সময় সেভ হয়েছে" };
}

// ===== স্টাফ ম্যানেজমেন্ট (শুধু ADMIN) =====

export async function createStaff(_prevState: AdminState, formData: FormData): Promise<AdminState> {
  const adminId = await requireAdmin();
  const parsed = staffSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
    permissions: formData.getAll("permissions"),
  });
  if (!parsed.success) {
    return { errors: z.flattenError(parsed.error).fieldErrors };
  }

  const existing = await prisma.user.findUnique({ where: { email: parsed.data.email } });
  if (existing) {
    return { errors: { email: ["এই ইমেইলে ইতিমধ্যে অ্যাকাউন্ট আছে"] } };
  }

  const staff = await prisma.user.create({
    data: {
      name: parsed.data.name,
      email: parsed.data.email,
      password: await hashPassword(parsed.data.password),
      role: "STAFF",
      permissions: parsed.data.permissions,
    },
  });

  await logAudit(adminId, "CREATE", "USER", staff.id, {
    role: "STAFF",
    permissions: parsed.data.permissions,
  });

  revalidatePath("/admin/staff");
  return { message: "স্টাফ অ্যাকাউন্ট তৈরি হয়েছে" };
}

export async function updateStaffPermissions(
  staffId: string,
  _prevState: AdminState,
  formData: FormData
): Promise<AdminState> {
  const adminId = await requireAdmin();
  const parsed = staffPermissionsSchema.safeParse({
    permissions: formData.getAll("permissions"),
  });
  if (!parsed.success) {
    return { errors: z.flattenError(parsed.error).fieldErrors };
  }

  const staff = await prisma.user.findUnique({ where: { id: staffId } });
  if (!staff || staff.role !== "STAFF") {
    return { errors: { permissions: ["স্টাফ খুঁজে পাওয়া যায়নি"] } };
  }

  await prisma.user.update({
    where: { id: staffId },
    data: { permissions: parsed.data.permissions },
  });

  await logAudit(adminId, "UPDATE", "USER", staffId, {
    permissions: parsed.data.permissions,
  });

  revalidatePath("/admin/staff");
  return { message: "পারমিশন আপডেট হয়েছে" };
}

export async function deleteStaff(staffId: string, _prevState: AdminState): Promise<AdminState> {
  const adminId = await requireAdmin();
  const staff = await prisma.user.findUnique({ where: { id: staffId } });
  if (!staff || staff.role !== "STAFF") {
    return { errors: { form: ["স্টাফ খুঁজে পাওয়া যায়নি"] } };
  }

  // অডিট লগ অমোচনীয় — রেকর্ড থাকা স্টাফ ডিলিট করা যায় না
  const auditCount = await prisma.auditLog.count({ where: { adminId: staffId } });
  if (auditCount > 0) {
    return { errors: { form: ["এই স্টাফের অডিট রেকর্ড থাকায় ডিলিট করা যাবে না"] } };
  }

  await prisma.user.delete({ where: { id: staffId } });

  await logAudit(adminId, "DELETE", "USER", staffId, { role: "STAFF" });

  revalidatePath("/admin/staff");
  return { message: "স্টাফ ডিলিট হয়েছে" };
}

// ===== অ্যাডমিন রোল রিকোয়েস্ট রিভিউ (শুধু ADMIN) =====

export async function approveAdminRequest(id: string) {
  const adminId = await requireAdmin();
  const request = await prisma.adminRequest.findUnique({ where: { id }, include: { user: { select: { role: true } } } });
  if (!request) throw new Error("অনুরোধ খুঁজে পাওয়া যায়নি");
  if (request.status !== "PENDING") throw new Error("এই অনুরোধ ইতিমধ্যে রিভিউ হয়েছে");

  await prisma.$transaction([
    prisma.user.update({ where: { id: request.userId }, data: { role: "ADMIN" } }),
    prisma.adminRequest.update({
      where: { id },
      data: { status: "APPROVED", reviewedAt: new Date(), reviewedById: adminId },
    }),
  ]);

  await logAudit(adminId, "APPROVE", "USER", request.userId, {
    action: "ADMIN_ROLE_GRANTED",
    requestId: id,
  });

  revalidatePath("/admin/staff");
  revalidatePath("/become-admin");
}

export async function rejectAdminRequest(id: string) {
  const adminId = await requireAdmin();
  const request = await prisma.adminRequest.findUnique({ where: { id } });
  if (!request) throw new Error("অনুরোধ খুঁজে পাওয়া যায়নি");
  if (request.status !== "PENDING") throw new Error("এই অনুরোধ ইতিমধ্যে রিভিউ হয়েছে");

  await prisma.adminRequest.update({
    where: { id },
    data: { status: "REJECTED", reviewedAt: new Date(), reviewedById: adminId },
  });

  await logAudit(adminId, "REJECT", "USER", request.userId, {
    action: "ADMIN_ROLE_REJECTED",
    requestId: id,
  });

  revalidatePath("/admin/staff");
  revalidatePath("/become-admin");
}

// ===== ডেলিভারি কুরিয়ার API (অ্যাডমিন) =====
// অ্যাডমিন এখানেই কুরিয়ারের API তথ্য দেয়; সেলার শুধু সক্রিয় কুরিয়ার বেছে নেয়।

const COURIER_ID_PATTERN = /^[A-Z0-9_]{2,24}$/;

async function saveDeliveryCouriers(couriers: DeliveryCourier[]) {
  await prisma.siteSetting.upsert({
    where: { key: DELIVERY_COURIERS_KEY },
    create: { key: DELIVERY_COURIERS_KEY, value: { couriers } },
    update: { value: { couriers } },
  });
  invalidateDeliveryCouriersCache();
  revalidatePath("/admin/shipping");
  revalidatePath("/seller/shipping");
}

export async function saveDeliveryCourier(
  courierId: string,
  _prevState: AdminState,
  formData: FormData
): Promise<AdminState> {
  const adminId = await requireAdmin();

  const name = String(formData.get("name") ?? "").trim();
  const apiBaseUrl = String(formData.get("apiBaseUrl") ?? "").trim();
  const apiKey = String(formData.get("apiKey") ?? "").trim();
  const storeId = String(formData.get("storeId") ?? "").trim();
  const active = formData.get("active") === "true" || formData.get("active") === "on";

  if (name.length < 2 || name.length > 40) {
    return { errors: { name: ["কুরিয়ারের নাম ২–৪০ অক্ষরের হতে হবে"] } };
  }
  if (apiBaseUrl && !/^https?:\/\/\S+$/i.test(apiBaseUrl)) {
    return { errors: { apiBaseUrl: ["API URL http:// বা https:// দিয়ে শুরু হতে হবে"] } };
  }
  if (storeId.length > 60) {
    return { errors: { storeId: ["স্টোর/মার্চেন্ট আইডি ৬০ অক্ষরের মধ্যে হতে হবে"] } };
  }

  const couriers = await getDeliveryCouriers();
  const existing = couriers.find((courier) => courier.id === courierId);
  const generatedId =
    slugify(name).toUpperCase().replace(/[^A-Z0-9_]/g, "_").slice(0, 24) ||
    `COURIER_${Date.now().toString().slice(-6)}`;
  const id = existing?.id ?? generatedId;

  if (!COURIER_ID_PATTERN.test(id)) {
    return { errors: { name: ["নাম থেকে বৈধ কুরিয়ার আইডি তৈরি করা যায়নি"] } };
  }
  if (!existing && couriers.some((courier) => courier.id === id)) {
    return { errors: { name: ["এই নামে আরেকটি কুরিয়ার আগে থেকেই আছে"] } };
  }

  const next: DeliveryCourier = {
    id,
    name,
    apiBaseUrl,
    // এডিটে কী খালি রাখলে আগের কী-ই থাকবে
    apiKey: apiKey || existing?.apiKey || "",
    storeId: storeId || existing?.storeId || "",
    active,
    createdAt: existing?.createdAt || new Date().toISOString(),
  };

  await saveDeliveryCouriers(
    existing
      ? couriers.map((courier) => (courier.id === id ? next : courier))
      : [...couriers, next]
  );

  await logAudit(adminId, existing ? "UPDATE" : "CREATE", "DELIVERY_COURIER", id, {
    name,
    apiBaseUrl,
    storeId,
    active,
    hasApiKey: Boolean(next.apiKey),
  });

  return { message: `${name} ${existing ? "আপডেট হয়েছে" : "যোগ হয়েছে"}` };
}

export async function toggleDeliveryCourier(courierId: string) {
  const adminId = await requireAdmin();
  const couriers = await getDeliveryCouriers();
  const courier = couriers.find((item) => item.id === courierId);
  if (!courier) return;

  const next = couriers.map((item) =>
    item.id === courierId ? { ...item, active: !item.active } : item
  );
  await saveDeliveryCouriers(next);
  await logAudit(adminId, "UPDATE", "DELIVERY_COURIER", courierId, {
    active: !courier.active,
  });
}

export async function deleteDeliveryCourier(courierId: string) {
  const adminId = await requireAdmin();
  const couriers = await getDeliveryCouriers();
  if (!couriers.some((courier) => courier.id === courierId)) return;

  await saveDeliveryCouriers(couriers.filter((courier) => courier.id !== courierId));
  await logAudit(adminId, "DELETE", "DELIVERY_COURIER", courierId);
}
