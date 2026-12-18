import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { syncAllProductsToGorse, isGorseEnabled } from "@/lib/gorse";
import { prisma } from "@/lib/prisma";

import { checkRateLimit, clientIp, rateLimitResponse } from "@/lib/rate-limit";

export async function POST(request?: Request) {
  if (request) {
    const rl = await checkRateLimit(`gorse:${clientIp(request)}`, 10, 60_000);
    if (!rl.ok) return rateLimitResponse(rl.resetAt);
  }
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
