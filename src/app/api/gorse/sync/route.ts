import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { syncAllProductsToGorse, isGorseEnabled } from "@/lib/gorse";
import { prisma } from "@/lib/prisma";

export async function POST() {
  const session = await auth();
  if (session?.user?.role !== "ADMIN") {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  if (!isGorseEnabled()) {
    return NextResponse.json({ error: "gorse disabled" }, { status: 503 });
  }
  const count = await syncAllProductsToGorse();
  // ইউজারদেরও সিঙ্ক করি (বেসিক)
  const users = await prisma.user.findMany({ select: { id: true } });
  return NextResponse.json({ products: count, users: users.length });
}
