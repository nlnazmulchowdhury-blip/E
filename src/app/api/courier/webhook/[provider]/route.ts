import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, clientIp, rateLimitResponse } from "@/lib/rate-limit";
import { syncShipmentTracking } from "@/lib/courier-sync";

const EVENTS_KEY = "courier.webhook.events";
const MAX_EVENTS = 500;

function secureEqual(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

// কোন কুরিয়ার কোন env সিক্রেট দিয়ে ওয়েবহুক যাচাই করে
function webhookSecret(provider: string) {
  if (provider === "REDX") return process.env.REDX_WEBHOOK_SECRET ?? "";
  if (provider === "PATHOA") return process.env.PATHOA_WEBHOOK_SECRET ?? "";
  if (provider === "STEADFAST") return process.env.STEADFAST_WEBHOOK_SECRET ?? "";
  return "";
}

function readString(body: Record<string, unknown>, keys: string[]) {
  for (const key of keys) {
    const value = body[key];
    if (typeof value === "string" && value.trim()) return value.trim();
    if (typeof value === "number") return String(value);
  }
  return "";
}

// একই ওয়েবহুক ইভেন্ট একবারই প্রক্রিয়া হয়
async function claimEvent(eventId: string) {
  const key = EVENTS_KEY;
  const row = await prisma.siteSetting.findUnique({ where: { key } });
  const existing = Array.isArray(row?.value) ? (row.value as unknown[]) : [];
  const ids = existing.filter((item): item is string => typeof item === "string");
  if (ids.includes(eventId)) return false;

  const next = [...ids, eventId].slice(-MAX_EVENTS);
  await prisma.siteSetting.upsert({
    where: { key },
    create: { key, value: next },
    update: { value: next },
  });
  return true;
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ provider: string }> }
) {
  const rl = await checkRateLimit(`webhook:${clientIp(request)}`, 100, 60_000);
  if (!rl.ok) return rateLimitResponse(rl.resetAt);
  const { provider } = await params;
  const id = provider.toUpperCase();
  const secret = webhookSecret(id);

  if (!secret) {
    return NextResponse.json(
      { ok: false, error: `${id} ওয়েবহুক সিক্রেট সেট করা নেই` },
      { status: 503 }
    );
  }

  const presented =
    request.headers.get("x-webhook-secret") ??
    request.headers.get("x-redx-signature") ??
    request.headers.get("x-webhook-token") ??
    "";
  if (!presented || !secureEqual(presented, secret)) {
    return NextResponse.json({ ok: false, error: "সিগনেচার মেলেনি" }, { status: 401 });
  }

  const raw = await request.text();
  let body: Record<string, unknown> = {};
  try {
    body = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
  } catch {
    return NextResponse.json({ ok: false, error: "JSON পড়া যায়নি" }, { status: 400 });
  }

  // Replay protection: if provider sends a timestamp, reject stale/future events.
  const eventTimeRaw = readString(body, ["timestamp", "event_time", "time", "created_at", "createdAt"]);
  if (eventTimeRaw) {
    const ts = Date.parse(eventTimeRaw);
    if (!Number.isNaN(ts)) {
      const age = Math.abs(Date.now() - ts);
      if (age > 5 * 60 * 1000) {
        return NextResponse.json({ ok: false, error: "ইভেন্টের সময় অবৈধ" }, { status: 400 });
      }
    }
  }

  const trackingId = readString(body, [
    "tracking_id",
    "trackingId",
    "tracking_code",
    "trackingCode",
    "consignment_id",
    "consignmentId",
  ]);
  const eventId =
    readString(body, ["event_id", "eventId", "id"]) ||
    createHash("sha256").update(`${trackingId}|${raw}`).digest("hex");

  if (!(await claimEvent(eventId))) {
    return NextResponse.json({ ok: true, duplicate: true });
  }

  if (!trackingId) {
    return NextResponse.json({ ok: true, ignored: "ট্র্যাকিং নম্বর নেই" });
  }

  // ওয়েবহুক শুধু ট্রিগার — আসল অবস্থা ট্র্যাকিং API থেকেই নেওয়া হয়
  const shipment = await prisma.shipment.findFirst({
    where: { trackingCode: trackingId },
    select: { orderId: true },
  });
  if (!shipment) {
    return NextResponse.json({ ok: true, ignored: "এই ট্র্যাকিং নম্বরের শিপমেন্ট নেই" });
  }

  const result = await syncShipmentTracking(shipment.orderId);
  if (!result.ok) {
    return NextResponse.json({ ok: false, error: result.error }, { status: 502 });
  }
  return NextResponse.json({ ok: true, status: result.status, applied: result.applied });
}
