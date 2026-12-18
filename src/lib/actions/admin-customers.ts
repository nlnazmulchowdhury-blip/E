"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdminOrStaff } from "@/lib/permissions";
import { auth } from "@/auth";

// Re-export logAudit helper usage by local function
async function audit(adminId: string, action: string, entity: string, entityId?: string, details?: unknown) {
  await prisma.auditLog.create({
    data: { adminId, action, entity, entityId: entityId ?? null, details: (details as object) ?? undefined },
  });
}

const SETTINGS_KEYS = {
  newDays: "CUSTOMER_NEW_DAYS",
  regularMinOrders: "CUSTOMER_REGULAR_MIN_ORDERS",
  vipMinOrders: "CUSTOMER_VIP_MIN_ORDERS",
  vipMinSpend: "CUSTOMER_VIP_MIN_SPEND",
} as const;

const DEFAULTS = {
  newDays: 30,
  regularMinOrders: 2,
  vipMinOrders: 5,
  vipMinSpend: 50000,
};

async function getSettingNumber(key: string, fallback: number): Promise<number> {
  const row = await prisma.siteSetting.findUnique({ where: { key } });
  const v = row?.value;
  if (typeof v === "number") return v;
  if (typeof v === "string" && !Number.isNaN(Number(v))) return Number(v);
  if (typeof v === "object" && v !== null && "value" in (v as Record<string, unknown>)) {
    const inner = (v as Record<string, unknown>).value;
    if (typeof inner === "number") return inner;
    if (typeof inner === "string" && !Number.isNaN(Number(inner))) return Number(inner);
  }
  return fallback;
}

export async function getCustomerSettings() {
  await requireAdminOrStaff("customers");
  const [newDays, regularMinOrders, vipMinOrders, vipMinSpend] = await Promise.all([
    getSettingNumber(SETTINGS_KEYS.newDays, DEFAULTS.newDays),
    getSettingNumber(SETTINGS_KEYS.regularMinOrders, DEFAULTS.regularMinOrders),
    getSettingNumber(SETTINGS_KEYS.vipMinOrders, DEFAULTS.vipMinOrders),
    getSettingNumber(SETTINGS_KEYS.vipMinSpend, DEFAULTS.vipMinSpend),
  ]);
  return { newDays, regularMinOrders, vipMinOrders, vipMinSpend };
}

export async function saveCustomerSettings(formData: FormData) {
  const adminId = await requireAdminOrStaff("customers");
  const newDays = Number(formData.get("newDays"));
  const regularMinOrders = Number(formData.get("regularMinOrders"));
  const vipMinOrders = Number(formData.get("vipMinOrders"));
  const vipMinSpend = Number(formData.get("vipMinSpend"));

  if (!Number.isFinite(newDays) || newDays < 1 || newDays > 365) throw new Error("নতুন কাস্টমার সময়সীমা ভুল");
  if (!Number.isFinite(regularMinOrders) || regularMinOrders < 1) throw new Error("Regular criteria ভুল");
  if (!Number.isFinite(vipMinOrders) || vipMinOrders < 1) throw new Error("VIP criteria ভুল");
  if (!Number.isFinite(vipMinSpend) || vipMinSpend < 0) throw new Error("VIP খরচ criteria ভুল");

  const entries: [string, number][] = [
    [SETTINGS_KEYS.newDays, newDays],
    [SETTINGS_KEYS.regularMinOrders, regularMinOrders],
    [SETTINGS_KEYS.vipMinOrders, vipMinOrders],
    [SETTINGS_KEYS.vipMinSpend, vipMinSpend],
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
  await audit(adminId, "UPDATE", "CUSTOMER_SETTINGS", undefined, {
    newDays, regularMinOrders, vipMinOrders, vipMinSpend,
  });
  revalidatePath("/admin/customers");
  revalidatePath("/admin/customers/settings");
}

export type CustomerType = "NEW" | "REGULAR" | "VIP";

export type CustomerRow = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  avatarUrl: string | null;
  status: string;
  emailVerified: boolean;
  phoneVerified: boolean;
  riskLevel: string | null;
  ipAddress: string | null;
  deviceInfo: string | null;
  totalOrders: number;
  totalPurchaseAmount: number;
  customerType: CustomerType;
  createdAt: Date;
  lastActive: Date | null;
  deletedAt: Date | null;
};

function classifyType(
  createdAt: Date,
  successfulOrders: number,
  totalOrders: number,
  totalSpend: number,
  settings: { newDays: number; regularMinOrders: number; vipMinOrders: number; vipMinSpend: number }
): CustomerType {
  const now = Date.now();
  const ageDays = (now - new Date(createdAt).getTime()) / (1000 * 60 * 60 * 24);
  if (totalOrders >= settings.vipMinOrders || totalSpend >= settings.vipMinSpend) return "VIP";
  if (successfulOrders >= settings.regularMinOrders) return "REGULAR";
  if (ageDays <= settings.newDays) return "NEW";
  return "REGULAR";
}

export async function getCustomerStats() {
  await requireAdminOrStaff("customers");
  const settings = await getCustomerSettings();
  const customers = await prisma.user.findMany({
    where: { role: "CUSTOMER", deletedAt: null },
    select: { id: true, createdAt: true, riskLevel: true },
  });
  // aggregate orders per user
  const orderCounts = await prisma.order.groupBy({
    by: ["userId"],
    where: { parentId: null },
    _count: { _all: true },
  });
  const deliveredSpend = await prisma.order.groupBy({
    by: ["userId"],
    where: { parentId: null, status: "DELIVERED" },
    _sum: { total: true },
  });
  const successfulCounts = await prisma.order.groupBy({
    by: ["userId"],
    where: { parentId: null, status: "DELIVERED" },
    _count: { _all: true },
  });

  const orderCountMap = new Map(orderCounts.map((o) => [o.userId, o._count._all]));
  const spendMap = new Map(deliveredSpend.map((o) => [o.userId, Number(o._sum.total ?? 0)]));
  const successMap = new Map(successfulCounts.map((o) => [o.userId, o._count._all]));

  let newC = 0, regularC = 0, vipC = 0, riskC = 0;
  for (const c of customers) {
    if (c.riskLevel) riskC++;
    const totalOrders = orderCountMap.get(c.id) ?? 0;
    const successful = successMap.get(c.id) ?? 0;
    const spend = spendMap.get(c.id) ?? 0;
    const type = classifyType(c.createdAt, successful, totalOrders, spend, settings);
    if (type === "NEW") newC++;
    else if (type === "VIP") vipC++;
    else regularC++;
  }
  return { newCustomers: newC, regularCustomers: regularC, vipCustomers: vipC, riskCustomers: riskC, total: customers.length };
}

export type CustomersQuery = {
  page?: number;
  pageSize?: number;
  search?: string;
  filter?: string;
  sortBy?: string;
  regFrom?: string;
  regTo?: string;
  ordersMin?: number;
  ordersMax?: number;
  spendMin?: number;
  spendMax?: number;
  activeFrom?: string;
  activeTo?: string;
};

export async function getCustomers(q: CustomersQuery = {}) {
  await requireAdminOrStaff("customers");
  const session = await auth();
  const isAdmin = session?.user?.role === "ADMIN";
  const settings = await getCustomerSettings();
  const page = Math.max(1, q.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, q.pageSize ?? 20));
  const skip = (page - 1) * pageSize;

  // Build where clause
  const where: Record<string, unknown> = { role: "CUSTOMER" };
  // soft delete: hide deleted by default
  where.deletedAt = null;

  const search = (q.search ?? "").trim();
  if (search) {
    where.OR = [
      { name: { contains: search, mode: "insensitive" } },
      { email: { contains: search, mode: "insensitive" } },
      { phone: { contains: search, mode: "insensitive" } },
      { id: { contains: search, mode: "insensitive" } },
    ];
  }

  // registration date filter
  if (q.regFrom || q.regTo) {
    const createdAt: Record<string, Date> = {};
    if (q.regFrom) createdAt.gte = new Date(q.regFrom);
    if (q.regTo) createdAt.lte = new Date(q.regTo);
    where.createdAt = createdAt;
  }

  // last active date filter
  if (q.activeFrom || q.activeTo) {
    const lastLoginAt: Record<string, Date> = {};
    if (q.activeFrom) lastLoginAt.gte = new Date(q.activeFrom);
    if (q.activeTo) lastLoginAt.lte = new Date(q.activeTo);
    where.lastLoginAt = lastLoginAt;
  }

  // filter by status/type/risk/verification
  const filter = q.filter ?? "ALL";
  if (filter === "BLOCKED") where.status = "SUSPENDED";
  if (filter === "ACTIVE") where.status = "ACTIVE";
  if (filter === "VERIFIED") where.emailVerified = true;
  if (filter === "UNVERIFIED") where.emailVerified = false;
  if (filter === "RISK") where.riskLevel = { not: null };

  // সব ম্যাচিং ইউজার এনে আগে ফিল্টার/সর্ট করি, তারপর পেজ ভাগ করি —
  // নাহলে টাইপ/অর্ডার/খরচের ফিল্টার ও সর্ট শুধু একটি পেজের ওপর কাজ করত
  const users = await prisma.user.findMany({
    where,
    orderBy: { createdAt: "desc" },
    include: {
      customerDevices: { orderBy: { lastSeenAt: "desc" }, take: 1 },
    },
  });

  const ids = users.map((u) => u.id);

  // aggregates
  const orderCounts = await prisma.order.groupBy({
    by: ["userId"],
    where: { parentId: null, userId: { in: ids } },
    _count: { _all: true },
  });
  const deliveredSpend = await prisma.order.groupBy({
    by: ["userId"],
    where: { parentId: null, status: "DELIVERED", userId: { in: ids } },
    _sum: { total: true },
  });
  const successfulCounts = await prisma.order.groupBy({
    by: ["userId"],
    where: { parentId: null, status: "DELIVERED", userId: { in: ids } },
    _count: { _all: true },
  });

  const orderCountMap = new Map(orderCounts.map((o) => [o.userId, o._count._all]));
  const spendMap = new Map(deliveredSpend.map((o) => [o.userId, Number(o._sum.total ?? 0)]));
  const successMap = new Map(successfulCounts.map((o) => [o.userId, o._count._all]));

  let rows: CustomerRow[] = users.map((u) => {
    const totalOrders = orderCountMap.get(u.id) ?? 0;
    const successful = successMap.get(u.id) ?? 0;
    const spend = spendMap.get(u.id) ?? 0;
    const device = u.customerDevices[0];
    const lastActive = u.lastLoginAt ?? device?.lastSeenAt ?? null;
    return {
      id: u.id,
      name: u.name,
      email: u.email,
      phone: u.phone,
      avatarUrl: u.avatarUrl,
      status: u.status,
      emailVerified: u.emailVerified,
      phoneVerified: u.phoneVerified,
      riskLevel: u.riskLevel,
      ipAddress: isAdmin ? (device?.ipAddress ?? null) : null,
      deviceInfo: isAdmin ? (device?.deviceInfo ?? device?.userAgent ?? null) : null,
      totalOrders,
      totalPurchaseAmount: spend,
      customerType: classifyType(u.createdAt, successful, totalOrders, spend, settings),
      createdAt: u.createdAt,
      lastActive,
      deletedAt: u.deletedAt,
    };
  });

  // Apply type filter
  if (filter === "NEW") rows = rows.filter((r) => r.customerType === "NEW");
  if (filter === "REGULAR") rows = rows.filter((r) => r.customerType === "REGULAR");
  if (filter === "VIP") rows = rows.filter((r) => r.customerType === "VIP");

  // Apply orders/spend filters
  if (q.ordersMin !== undefined) rows = rows.filter((r) => r.totalOrders >= q.ordersMin!);
  if (q.ordersMax !== undefined) rows = rows.filter((r) => r.totalOrders <= q.ordersMax!);
  if (q.spendMin !== undefined) rows = rows.filter((r) => r.totalPurchaseAmount >= q.spendMin!);
  if (q.spendMax !== undefined) rows = rows.filter((r) => r.totalPurchaseAmount <= q.spendMax!);

  // Sorting
  const sortBy = q.sortBy ?? "NEWEST";
  rows.sort((a, b) => {
    switch (sortBy) {
      case "OLDEST": return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      case "MOST_ORDERS": return b.totalOrders - a.totalOrders;
      case "HIGHEST_SPEND": return b.totalPurchaseAmount - a.totalPurchaseAmount;
      case "RECENTLY_ACTIVE": return (b.lastActive?.getTime() ?? 0) - (a.lastActive?.getTime() ?? 0);
      default: return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    }
  });

  const total = rows.length;
  const pagedRows = rows.slice(skip, skip + pageSize);
  return { rows: pagedRows, total, page, pageSize, hasMore: skip + pagedRows.length < total };
}

export async function getCustomerDetail(id: string) {
  await requireAdminOrStaff("customers");
  const session = await auth();
  const isAdmin = session?.user?.role === "ADMIN";
  const user = await prisma.user.findUnique({
    where: { id },
    include: {
      addresses: true,
      customerDevices: { orderBy: { lastSeenAt: "desc" } },
      customerActivities: { orderBy: { createdAt: "desc" }, take: 50 },
      customerRisks: { orderBy: { createdAt: "desc" } },
      customerBlockHistory: { orderBy: { createdAt: "desc" } },
      customerAdminNotes: { orderBy: { createdAt: "desc" }, include: { admin: { select: { name: true, email: true } } } },
    },
  });
  if (!user || user.role !== "CUSTOMER") throw new Error("কাস্টমার খুঁজে পাওয়া যায়নি");
  if (!isAdmin) {
    user.customerDevices = user.customerDevices.map((d) => ({ ...d, ipAddress: null }));
  }

  const orders = await prisma.order.findMany({
    where: { userId: id, parentId: null },
    include: { items: true, payment: true, shipment: true },
    orderBy: { createdAt: "desc" },
  });

  const totalOrders = orders.length;
  const successfulOrders = orders.filter((o) => o.status === "DELIVERED").length;
  const cancelledOrders = orders.filter((o) => o.status === "CANCELLED").length;
  const returnedOrders = orders.filter((o) => o.status === "RETURNED" || o.status === "REFUNDED").length;
  const totalSpend = orders.filter((o) => o.status === "DELIVERED").reduce((s, o) => s + Number(o.total ?? o.subtotal ?? 0), 0);
  const avgOrderValue = totalOrders > 0 ? totalSpend / (successfulOrders || 1) : 0;
  const lastOrderDate = orders[0]?.createdAt ?? null;

  const settings = await getCustomerSettings();
  const customerType = classifyType(user.createdAt, successfulOrders, totalOrders, totalSpend, settings);

  return {
    user,
    orders,
    stats: {
      totalOrders,
      successfulOrders,
      cancelledOrders,
      returnedOrders,
      totalSpend,
      avgOrderValue,
      lastOrderDate,
    },
    customerType,
  };
}

export async function blockCustomer(
  id: string,
  reason: string,
  blockType: "PERMANENT" | "TEMPORARY",
  expiresAt: string | null,
  note?: string
) {
  const adminId = await requireAdminOrStaff("customers");
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) throw new Error("কাস্টমার খুঁজে পাওয়া যায়নি");
  if (user.role !== "CUSTOMER") throw new Error("শুধু কাস্টমার ব্লক করা যাবে");

  const trimmedReason = reason.trim();
  if (trimmedReason.length < 3) throw new Error("ব্লকের কারণ দিন");

  let expiry: Date | null = null;
  if (blockType === "TEMPORARY") {
    if (!expiresAt) throw new Error("Temporary block-এর মেয়াদ দিন");
    expiry = new Date(expiresAt);
    if (Number.isNaN(expiry.getTime()) || expiry <= new Date()) throw new Error("মেয়াদ ভবিষ্যতে হতে হবে");
  }

  await prisma.$transaction([
    prisma.user.update({ where: { id }, data: { status: "SUSPENDED" } }),
    prisma.customerBlockHistory.create({
      data: {
        userId: id,
        adminId,
        action: "BLOCK",
        blockType,
        reason: trimmedReason,
        note: note?.trim() || null,
        expiresAt: expiry,
      },
    }),
  ]);
  await audit(adminId, "BLOCK", "CUSTOMER", id, { reason: trimmedReason, blockType, expiresAt: expiry, note });
  revalidatePath("/admin/customers");
  revalidatePath(`/admin/customers/${id}`);
  return { ok: true };
}

export async function unblockCustomer(id: string, note?: string) {
  const adminId = await requireAdminOrStaff("customers");
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) throw new Error("কাস্টমার খুঁজে পাওয়া যায়নি");

  await prisma.$transaction([
    prisma.user.update({ where: { id }, data: { status: "ACTIVE" } }),
    prisma.customerBlockHistory.create({
      data: {
        userId: id,
        adminId,
        action: "UNBLOCK",
        reason: "Admin unblock",
        note: note?.trim() || null,
      },
    }),
  ]);
  await audit(adminId, "UNBLOCK", "CUSTOMER", id, { note });
  revalidatePath("/admin/customers");
  revalidatePath(`/admin/customers/${id}`);
  return { ok: true };
}

export async function deleteCustomer(id: string, reason: string) {
  const adminId = await requireAdminOrStaff("customers");
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) throw new Error("কাস্টমার খুঁজে পাওয়া যায়নি");
  if (user.role !== "CUSTOMER") throw new Error("শুধু কাস্টমার ডিলিট করা যাবে");

  const trimmedReason = reason.trim();
  if (trimmedReason.length < 3) throw new Error("ডিলিটের কারণ দিন");

  // Soft delete: mark deletedAt, anonymize? Keep orders/transactions intact.
  await prisma.user.update({
    where: { id },
    data: { deletedAt: new Date(), status: "SUSPENDED" },
  });
  await audit(adminId, "DELETE", "CUSTOMER", id, { reason: trimmedReason, softDelete: true });
  revalidatePath("/admin/customers");
  return { ok: true };
}

export async function markCustomerRisk(
  id: string,
  riskLevel: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL",
  reasons: string[],
  note?: string
) {
  const adminId = await requireAdminOrStaff("customers");
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) throw new Error("কাস্টমার খুঁজে পাওয়া যায়নি");

  const cleanedReasons = reasons.map((r) => r.trim()).filter(Boolean);
  if (cleanedReasons.length === 0) throw new Error("কমপক্ষে একটি কারণ দিন");

  await prisma.$transaction([
    prisma.customerRisk.create({
      data: {
        userId: id,
        riskLevel,
        reasons: cleanedReasons,
        flaggedById: adminId,
        note: note?.trim() || null,
      },
    }),
    prisma.user.update({ where: { id }, data: { riskLevel } }),
  ]);
  await audit(adminId, "MARK_RISK", "CUSTOMER", id, { riskLevel, reasons: cleanedReasons, note });
  revalidatePath("/admin/customers");
  revalidatePath(`/admin/customers/${id}`);
  return { ok: true };
}

export async function removeCustomerRisk(id: string, note?: string) {
  const adminId = await requireAdminOrStaff("customers");
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) throw new Error("কাস্টমার খুঁজে পাওয়া যায়নি");

  // Resolve latest unresolved risk
  const latest = await prisma.customerRisk.findFirst({
    where: { userId: id, resolved: false },
    orderBy: { createdAt: "desc" },
  });
  if (latest) {
    await prisma.customerRisk.update({
      where: { id: latest.id },
      data: { resolved: true, resolvedAt: new Date(), resolvedById: adminId, note: note?.trim() || latest.note },
    });
  }
  // If no other unresolved risks, clear user.riskLevel
  const remaining = await prisma.customerRisk.count({ where: { userId: id, resolved: false } });
  await prisma.user.update({ where: { id }, data: { riskLevel: remaining > 0 ? user.riskLevel : null } });
  await audit(adminId, "REMOVE_RISK", "CUSTOMER", id, { note });
  revalidatePath("/admin/customers");
  revalidatePath(`/admin/customers/${id}`);
  return { ok: true };
}

export async function addCustomerNote(id: string, note: string) {
  const adminId = await requireAdminOrStaff("customers");
  const trimmed = note.trim();
  if (trimmed.length < 2) throw new Error("নোট দিন");
  await prisma.customerAdminNote.create({
    data: { userId: id, adminId, note: trimmed },
  });
  await audit(adminId, "ADD_NOTE", "CUSTOMER", id, { note: trimmed });
  revalidatePath(`/admin/customers/${id}`);
  return { ok: true };
}

// Auto-expire temporary blocks: call from login flow ideally; expose helper
export async function expireTemporaryBlocks() {
  const expired = await prisma.customerBlockHistory.findMany({
    where: {
      action: "BLOCK",
      blockType: "TEMPORARY",
      expiresAt: { lt: new Date() },
    },
    select: { userId: true },
    distinct: ["userId"],
  });
  // only unblock if no newer block
  for (const e of expired) {
    const latest = await prisma.customerBlockHistory.findFirst({
      where: { userId: e.userId },
      orderBy: { createdAt: "desc" },
    });
    if (latest && latest.action === "BLOCK" && latest.blockType === "TEMPORARY" && latest.expiresAt && latest.expiresAt < new Date()) {
      await prisma.user.update({ where: { id: e.userId }, data: { status: "ACTIVE" } });
    }
  }
}

