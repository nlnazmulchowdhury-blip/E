"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { recordFeedback } from "@/lib/gorse";

// নতুন অবস্থাটা ফেরত দিই, যাতে ক্লায়েন্ট রিফ্রেশের অপেক্ষা না করে
// সঙ্গে সঙ্গে হার্ট আইকনটা ঠিক দেখাতে পারে
export async function toggleWishlist(productId: string) {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }

  const userId = session.user.id;
  const existing = await prisma.wishlistItem.findUnique({
    where: { userId_productId: { userId, productId } },
  });

  if (existing) {
    await prisma.wishlistItem.delete({ where: { id: existing.id } });
  } else {
    await prisma.wishlistItem.create({ data: { userId, productId } });
    void recordFeedback(userId, productId, "like");
  }

  revalidatePath("/wishlist");
  return { wishlisted: !existing };
}
