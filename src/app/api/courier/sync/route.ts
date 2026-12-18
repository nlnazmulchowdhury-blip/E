import { NextResponse } from "next/server";
import { checkRateLimit, clientIp, rateLimitResponse } from "@/lib/rate-limit";
import { syncActiveShipments } from "@/lib/courier-sync";

// কুরিয়ার পোলিং: Cron বা বাইরের শিডিউলার এই endpoint ডাকে।
// Authorization: Bearer <COURIER_SYNC_SECRET>
export async function GET(request: Request) {
  const rl = await checkRateLimit(`courier-sync:${clientIp(request)}`, 10, 60_000);
  if (!rl.ok) return rateLimitResponse(rl.resetAt);
  const secret = process.env.COURIER_SYNC_SECRET ?? process.env.CRON_SECRET ?? "";
  if (!secret) {
    return NextResponse.json(
      { ok: false, error: "COURIER_SYNC_SECRET সেট করা নেই" },
      { status: 503 }
    );
  }

  const header = request.headers.get("authorization") ?? "";
  const token = header.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : "";
  if (token !== secret) {
    return NextResponse.json({ ok: false, error: "অনুমতি নেই" }, { status: 401 });
  }

  const result = await syncActiveShipments(50);
  return NextResponse.json({ ok: true, ...result });
}

export const POST = GET;
