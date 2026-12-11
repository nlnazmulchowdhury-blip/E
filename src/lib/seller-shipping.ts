import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  emptySellerShippingMeta,
  emptyShipmentMeta,
  type SellerShippingMeta,
  type ShipmentMeta,
  type ShippingHistoryEntry,
} from "@/lib/shipping";

export function sellerShippingKey(sellerId: string) {
  return `seller-shipping:${sellerId}`;
}

function normalizeHistory(value: unknown): ShippingHistoryEntry[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is Record<string, unknown> => !!item && typeof item === "object")
    .map((item) => ({
      status: typeof item.status === "string" ? item.status : "PENDING",
      note: typeof item.note === "string" ? item.note : "",
      at: typeof item.at === "string" ? item.at : new Date().toISOString(),
    }));
}

function normalizeShipment(value: unknown): ShipmentMeta {
  if (!value || typeof value !== "object") return emptyShipmentMeta();
  const item = value as Record<string, unknown>;
  return {
    cost: typeof item.cost === "number" && Number.isFinite(item.cost) ? item.cost : 0,
    labelGeneratedAt:
      typeof item.labelGeneratedAt === "string" ? item.labelGeneratedAt : null,
    failedReason: typeof item.failedReason === "string" ? item.failedReason : null,
    history: normalizeHistory(item.history),
  };
}

export function normalizeSellerShippingMeta(value: unknown): SellerShippingMeta {
  const meta = emptySellerShippingMeta();
  if (!value || typeof value !== "object") return meta;
  const raw = value as Record<string, unknown>;

  if (raw.integrations && typeof raw.integrations === "object") {
    for (const [provider, state] of Object.entries(
      raw.integrations as Record<string, unknown>
    )) {
      if (!state || typeof state !== "object") continue;
      const item = state as Record<string, unknown>;
      meta.integrations[provider] = {
        connected: item.connected === true,
        connectedAt: typeof item.connectedAt === "string" ? item.connectedAt : null,
      };
    }
  }

  if (raw.shipments && typeof raw.shipments === "object") {
    for (const [orderId, shipment] of Object.entries(
      raw.shipments as Record<string, unknown>
    )) {
      meta.shipments[orderId] = normalizeShipment(shipment);
    }
  }

  return meta;
}

// কুরিয়ার/ওয়েবহুক থেকেও হিস্ট্রি লেখা হয় — একই ইভেন্ট দুবার ঢোকে না
export async function appendShippingHistory(
  sellerId: string,
  orderId: string,
  entry: ShippingHistoryEntry
): Promise<boolean> {
  const meta = await getSellerShippingMeta(sellerId);
  const current = meta.shipments[orderId] ?? emptyShipmentMeta();
  const duplicate = current.history.some(
    (item) => item.at === entry.at && item.note === entry.note
  );
  if (duplicate) return false;

  meta.shipments[orderId] = {
    cost: current.cost,
    labelGeneratedAt: current.labelGeneratedAt,
    failedReason:
      entry.status === "RETURNED" || entry.status === "DELIVERY_FAILED"
        ? entry.note
        : current.failedReason,
    history: [...current.history, entry].slice(-300),
  };

  const key = sellerShippingKey(sellerId);
  await prisma.siteSetting.upsert({
    where: { key },
    create: { key, value: meta as unknown as Prisma.InputJsonValue },
    update: { value: meta as unknown as Prisma.InputJsonValue },
  });
  return true;
}

export async function getSellerShippingMeta(sellerId: string): Promise<SellerShippingMeta> {
  const row = await prisma.siteSetting.findUnique({
    where: { key: sellerShippingKey(sellerId) },
  });
  return normalizeSellerShippingMeta(row?.value);
}
