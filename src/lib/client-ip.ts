import { headers } from "next/headers";

export async function getClientIp(): Promise<string | null> {
  try {
    const h = await headers();
    const forwarded = h.get("x-forwarded-for");
    if (forwarded) {
      const first = forwarded.split(",")[0]?.trim();
      if (first) return first;
    }
    const real = h.get("x-real-ip");
    if (real?.trim()) return real.trim();
    const cf = h.get("cf-connecting-ip");
    if (cf?.trim()) return cf.trim();
    return null;
  } catch {
    return null;
  }
}

export async function getClientUserAgent(): Promise<string | null> {
  try {
    const h = await headers();
    return h.get("user-agent");
  } catch {
    return null;
  }
}