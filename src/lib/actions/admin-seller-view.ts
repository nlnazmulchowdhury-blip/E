"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { ADMIN_SELLER_VIEW_COOKIE } from "@/lib/seller-context";

// অ্যাডমিন যেকোনো সেলারের প্যানেল খুলে সব কিছু ম্যানেজ করতে পারে
export async function openSellerPanel(sellerId: string) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  if (session.user.role !== "ADMIN") redirect("/access-denied");

  const seller = await prisma.sellerProfile.findUnique({
    where: { id: sellerId },
    select: { id: true, status: true, deletedAt: true, shop: { select: { id: true } } },
  });
  if (!seller || seller.deletedAt || seller.status !== "APPROVED" || !seller.shop) {
    redirect(`/admin/sellers/${sellerId}`);
  }

  const store = await cookies();
  store.set(ADMIN_SELLER_VIEW_COOKIE, seller.id, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 4, // ৪ ঘণ্টা
  });

  redirect("/seller");
}

// অ্যাডমিন ভিউ বন্ধ করে সেলার ডিটেইল পেজে ফেরে
export async function closeSellerPanel() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  if (session.user.role !== "ADMIN") redirect("/access-denied");

  const store = await cookies();
  const sellerId = store.get(ADMIN_SELLER_VIEW_COOKIE)?.value;
  store.delete(ADMIN_SELLER_VIEW_COOKIE);

  revalidatePath("/seller");
  redirect(sellerId ? `/admin/sellers/${sellerId}` : "/admin/sellers");
}
