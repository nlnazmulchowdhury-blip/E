"use server";

import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

export async function toggleShopFollow(shopId: string) {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }
  const userId = session.user.id;

  const shop = await prisma.shop.findUnique({ where: { id: shopId }, select: { slug: true } });
  if (!shop) return;

  const existing = await prisma.shopFollow.findUnique({
    where: { userId_shopId: { userId, shopId } },
  });

  if (existing) {
    await prisma.shopFollow.delete({ where: { id: existing.id } });
  } else {
    await prisma.shopFollow.create({ data: { userId, shopId } });
  }

  revalidatePath(`/shops/${shop.slug}`);
  revalidatePath("/shops/[slug]", "page");
}