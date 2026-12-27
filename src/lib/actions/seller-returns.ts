"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { resolveSellerProfile } from "@/lib/seller-context";

export type SellerReturnState = { message?: string; error?: string };

async function getProfile() {
  const session = await auth();
  if (!session?.user) throw new Error("Unauthorized");
  const profile = await resolveSellerProfile(session);
  if (!profile || profile.status !== "APPROVED" || !profile.shop) throw new Error("Forbidden");
  return profile;
}

export async function approveSellerReturn(requestId: string): Promise<SellerReturnState> {
  const profile = await getProfile();
  const req = await prisma.returnRequest.findUnique({ where: { id: requestId }, include: { order: true } });
  if (!req || req.order.sellerId !== profile.id) return { error: "Not found" };
  if (req.status !== "REQUESTED") return { error: "Already processed" };
  await prisma.returnRequest.update({
    where: { id: requestId },
    data: { status: "APPROVED", processedAt: new Date() },
  });
  revalidatePath("/seller/returns");
  return { message: "Approved" };
}

export async function rejectSellerReturn(requestId: string, reason: string): Promise<SellerReturnState> {
  const profile = await getProfile();
  const req = await prisma.returnRequest.findUnique({ where: { id: requestId }, include: { order: true } });
  if (!req || req.order.sellerId !== profile.id) return { error: "Not found" };
  if (req.status !== "REQUESTED") return { error: "Already processed" };
  if (!reason.trim()) return { error: "Reason required" };
  await prisma.returnRequest.update({
    where: { id: requestId },
    data: { status: "REJECTED", adminNote: reason.trim(), processedAt: new Date() },
  });
  revalidatePath("/seller/returns");
  return { message: "Rejected" };
}
