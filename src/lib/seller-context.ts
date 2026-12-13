import { cookies } from "next/headers";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

// অ্যাডমিন সেলার প্যানেল দেখার সময় এই কুকিতে সেলার প্রোফাইলের id থাকে
export const ADMIN_SELLER_VIEW_COOKIE = "admin_seller_view";

type Session = Awaited<ReturnType<typeof auth>>;

/** লগইন করা অ্যাডমিন এখন কোন সেলারের প্যানেল দেখছে (না থাকলে null) */
export async function getAdminViewedSellerId(): Promise<string | null> {
  const session = await auth();
  if (session?.user?.role !== "ADMIN") return null;
  const store = await cookies();
  return store.get(ADMIN_SELLER_VIEW_COOKIE)?.value || null;
}

/**
 * সেলার প্যানেলের প্রোফাইল ঠিক করে:
 * - অ্যাডমিন হলে কুকিতে বেছে নেওয়া সেলারের প্রোফাইল
 * - সেলার হলে নিজের প্রোফাইল
 * - সেলার স্টাফ হলে মালিকের প্রোফাইল
 */
export async function resolveSellerProfile(session: Session) {
  if (!session?.user?.id) return null;

  if (session.user.role === "ADMIN") {
    // অ্যাডমিন সেলার প্যানেল দেখার সময় কুকিতে বেছে নেওয়া সেলারের id থাকে
    const viewedId = await getAdminViewedSellerId();
    if (viewedId) {
      return prisma.sellerProfile.findUnique({
        where: { id: viewedId },
        include: { shop: true },
      });
    }
    // অ্যাডমিন ও সেলার দুটোই হলে নিজের সেলার প্রোফাইল দেখায় —
    // কুকি না থাকলেও নিজের সেলার প্যানেলে ঢুকতে পারে
    const own = await prisma.sellerProfile.findUnique({
      where: { userId: session.user.id },
      include: { shop: true },
    });
    if (own) return own;
    return null;
  }

  let profile = await prisma.sellerProfile.findUnique({
    where: { userId: session.user.id },
    include: { shop: true },
  });
  if (!profile && session.user.staffSellerId) {
    profile = await prisma.sellerProfile.findUnique({
      where: { id: session.user.staffSellerId },
      include: { shop: true },
    });
  }
  return profile;
}
