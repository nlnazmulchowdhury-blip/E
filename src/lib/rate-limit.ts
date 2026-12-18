// Distributed rate limiter.
// - Uses Upstash Redis when UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN are set.
// - Falls back to in-memory fixed window when Redis is unavailable or errors.
// NOTE: in-memory fallback is per-process only; configure Upstash for multi-instance.

import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

type Bucket = { count: number; resetAt: number };

const memoryStore: Map<string, Bucket> =
  (globalThis as { __temobayRateLimit?: Map<string, Bucket> }).__temobayRateLimit ??
  new Map<string, Bucket>();
(globalThis as { __temobayRateLimit?: Map<string, Bucket> }).__temobayRateLimit = memoryStore;

const upstashInstances = new Map<string, Ratelimit>();

function getUpstash(limit: number, windowMs: number): Ratelimit | null {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  const key = `${limit}:${windowMs}`;
  let instance = upstashInstances.get(key);
  if (instance) return instance;
  try {
    const redis = new Redis({ url, token });
    instance = new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(limit, `${Math.max(1, Math.ceil(windowMs / 1000))} s`),
      analytics: false,
    });
    upstashInstances.set(key, instance);
    return instance;
  } catch {
    return null;
  }
}

export type RateLimitResult = {
  ok: boolean;
  remaining: number;
  resetAt: number;
};

export async function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number
): Promise<RateLimitResult> {
  const upstash = getUpstash(limit, windowMs);
  if (upstash) {
    try {
      const result = await upstash.limit(key);
      return {
        ok: result.success,
        remaining: result.remaining,
        resetAt: result.reset,
      };
    } catch {
      // fall through to memory
    }
  }

  const now = Date.now();
  const bucket = memoryStore.get(key);
  if (!bucket || bucket.resetAt <= now) {
    memoryStore.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, remaining: limit - 1, resetAt: now + windowMs };
  }
  if (bucket.count >= limit) {
    return { ok: false, remaining: 0, resetAt: bucket.resetAt };
  }
  bucket.count += 1;
  return { ok: true, remaining: limit - bucket.count, resetAt: bucket.resetAt };
}

export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]!.trim();
  const real = request.headers.get("x-real-ip");
  if (real) return real.trim();
  return "unknown";
}

export function rateLimitResponse(resetAt: number) {
  return new Response(JSON.stringify({ error: "অনেক বেশি রিকোয়েস্ট — কিছুক্ষণ পরে আবার চেষ্টা করুন" }), {
    status: 429,
    headers: {
      "content-type": "application/json",
      "retry-after": String(Math.max(1, Math.ceil((resetAt - Date.now()) / 1000))),
    },
  });
}