"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { auth } from "@/auth";
import { resolveSellerProfile } from "@/lib/seller-context";
import { hashPassword } from "@/lib/password";
import { staffSchema, staffPermissionsSchema } from "@/lib/validation";
import { z } from "zod";

export type SellerStaffState = {
  errors?: Record<string, string[]>;
  message?: string;
};

async function getSellerProfile() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  // মালিক সেলার, অথবা অ্যাডমিন (সেলার প্যানেল ভিউ) স্টাফ ম্যানেজ করতে পারবে
  const profile = await resolveSellerProfile(session);
  if (!profile || profile.deletedAt || profile.status !== "APPROVED") {
    redirect("/access-denied");
  }
  return { session, profile };
}

export async function createSellerStaff(
  _prevState: SellerStaffState,
  formData: FormData
): Promise<SellerStaffState> {
  const { profile } = await getSellerProfile();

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

  await prisma.user.create({
    data: {
      name: parsed.data.name,
      email: parsed.data.email,
      password: await hashPassword(parsed.data.password),
      role: "STAFF",
      permissions: parsed.data.permissions,
      staffSellerId: profile.id,
    },
  });

  revalidatePath("/seller/staff");
  return { message: "স্টাফ অ্যাকাউন্ট তৈরি হয়েছে" };
}

export async function updateSellerStaffPermissions(
  staffId: string,
  _prevState: SellerStaffState,
  formData: FormData
): Promise<SellerStaffState> {
  const { profile } = await getSellerProfile();

  const parsed = staffPermissionsSchema.safeParse({
    permissions: formData.getAll("permissions"),
  });
  if (!parsed.success) {
    return { errors: z.flattenError(parsed.error).fieldErrors };
  }

  const staff = await prisma.user.findUnique({ where: { id: staffId } });
  if (!staff || staff.role !== "STAFF" || staff.staffSellerId !== profile.id) {
    return { errors: { permissions: ["স্টাফ খুঁজে পাওয়া যায়নি"] } };
  }

  await prisma.user.update({
    where: { id: staffId },
    data: { permissions: parsed.data.permissions },
  });

  revalidatePath("/seller/staff");
  return { message: "পারমিশন আপডেট হয়েছে" };
}

export async function deleteSellerStaff(
  staffId: string,
  _prevState: SellerStaffState
): Promise<SellerStaffState> {
  const { profile } = await getSellerProfile();

  const staff = await prisma.user.findUnique({ where: { id: staffId } });
  if (!staff || staff.role !== "STAFF" || staff.staffSellerId !== profile.id) {
    return { errors: { form: ["স্টাফ খুঁজে পাওয়া যায়নি"] } };
  }

  await prisma.user.delete({ where: { id: staffId } });

  revalidatePath("/seller/staff");
  return { message: "স্টাফ ডিলিট হয়েছে" };
}
