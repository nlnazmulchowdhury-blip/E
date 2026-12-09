import { prisma } from "@/lib/prisma";
import { CACHE_TTL, cached, invalidateCache } from "@/lib/cache";
import { DEFAULT_DELIVERY_COURIERS, type DeliveryCourier } from "@/lib/shipping";

export const DELIVERY_COURIERS_KEY = "delivery.couriers";
const CACHE_KEY = "delivery-couriers";

function asString(value: unknown, fallback = "") {
  return typeof value === "string" ? value : fallback;
}

export function normalizeDeliveryCouriers(value: unknown): DeliveryCourier[] {
  const raw = Array.isArray(value)
    ? value
    : value && typeof value === "object" && Array.isArray((value as { couriers?: unknown }).couriers)
      ? (value as { couriers: unknown[] }).couriers
      : [];

  return raw
    .filter((item): item is Record<string, unknown> => !!item && typeof item === "object")
    .map((item) => ({
      id: asString(item.id).trim().toUpperCase(),
      name: asString(item.name).trim(),
      apiBaseUrl: asString(item.apiBaseUrl).trim(),
      apiKey: asString(item.apiKey),
      storeId: asString(item.storeId).trim(),
      active: item.active !== false,
      createdAt: asString(item.createdAt),
    }))
    .filter((item) => item.id.length > 0 && item.name.length > 0);
}

// অ্যাডমিন কিছু না বদলালে ডিফল্ট কুরিয়ার তালিকা দেখায়; অ্যাডমিন একবার
// সেভ করলে তার দেওয়া তালিকাই (এমনকি খালি হলেও) চূড়ান্ত।
export async function getDeliveryCouriers(): Promise<DeliveryCourier[]> {
  return cached(CACHE_KEY, CACHE_TTL, async () => {
    const row = await prisma.siteSetting.findUnique({
      where: { key: DELIVERY_COURIERS_KEY },
    });
    if (!row) return DEFAULT_DELIVERY_COURIERS;
    return normalizeDeliveryCouriers(row.value);
  });
}

export async function getActiveDeliveryCouriers(): Promise<DeliveryCourier[]> {
  return (await getDeliveryCouriers()).filter((courier) => courier.active);
}

export function invalidateDeliveryCouriersCache() {
  invalidateCache(CACHE_KEY);
}
