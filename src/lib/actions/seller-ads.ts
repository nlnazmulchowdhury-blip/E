"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { resolveSellerProfile } from "@/lib/seller-context";

export type AdState = { error?: string; message?: string };

const ALLOWED_BUDGETS = [100, 200, 500];

export async function createProductAd(
  _prevState: AdState,
  formData: FormData
): Promise<AdState> {
  const session = await auth();
  if (!session?.user) return { error: "Unauthorized" };
  const profile = await resolveSellerProfile(session);
  if (!profile || profile.status !== "APPROVED" || !profile.shop) {
    return { error: "Forbidden" };
  }

  const productId = String(formData.get("productId") ?? "").trim();
  const dailyBudget = Number(formData.get("budget") ?? 0);
  if (!ALLOWED_BUDGETS.includes(dailyBudget)) {
    return { error: "বাজেট ১০০, ২০০ বা ৫০০ টাকা হতে হবে" };
  }

  const product = await prisma.product.findUnique({ where: { id: productId } });
  if (!product || product.sellerId !== profile.id || product.deletedAt) {
    return { error: "প্রোডাক্ট খুঁজে পাওয়া যায়নি" };
  }

  try {
    await prisma.$transaction(async (tx) => {
      const seller = await tx.sellerProfile.findUnique({
        where: { id: profile.id },
        select: { balance: true },
      });
      const balance = Number(seller?.balance ?? 0);
      if (balance < dailyBudget) {
        throw new Error(`ব্যালেন্স যথেষ্ট নয় — আছে ৳${balance.toFixed(0)}`);
      }

      const ad = await tx.productAd.create({
        data: {
          productId,
          sellerId: profile.id,
          dailyBudget,
          spend: dailyBudget,
        },
      });
      await tx.sellerProfile.update({
        where: { id: profile.id },
        data: { balance: { decrement: dailyBudget } },
      });
      await tx.transaction.create({
        data: {
          reference: `ad-${ad.id}`,
          type: "AD",
          amount: dailyBudget,
          method: "WALLET",
          status: "COMPLETED",
          description: `Boost: ${product.title}`,
          sellerId: profile.id,
        },
      });
    });
  } catch (e) {
    return { error: e instanceof Error ? e.message : "অ্যাড চালু করা যায়নি" };
  }

  revalidatePath("/seller/ads");
  revalidatePath("/seller/earnings");
  return { message: "অ্যাড চালু হয়েছে" };
}

export async function toggleAd(adId: string) {
  const session = await auth();
  if (!session?.user) throw new Error("Unauthorized");
  const profile = await resolveSellerProfile(session);
  if (!profile || profile.status !== "APPROVED" || !profile.shop) throw new Error("Forbidden");

  const ad = await prisma.productAd.findUnique({ where: { id: adId } });
  if (!ad || ad.sellerId !== profile.id) throw new Error("Not found");
  const next = ad.status === "ACTIVE" ? "PAUSED" : "ACTIVE";
  await prisma.productAd.update({ where: { id: adId }, data: { status: next } });
  revalidatePath("/seller/ads");
}
