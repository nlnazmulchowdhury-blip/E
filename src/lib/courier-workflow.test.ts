import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  sellerNextStatuses,
  SELLER_TRANSITIONS,
  ALLOWED_TRANSITIONS,
} from "@/lib/order-status";
import { shipmentStatusFromCourierText, SHIPMENT_STATUS_RANK } from "@/lib/shipping";

const mocks = vi.hoisted(() => ({
  prisma: {
    order: { findUnique: vi.fn() },
    $transaction: vi.fn(),
  },
}));

vi.mock("@/lib/prisma", () => ({ prisma: mocks.prisma }));

const { changeOrderStatus } = await import("@/lib/order-status-change");

beforeEach(() => {
  vi.clearAllMocks();
});

describe("সেলারের অনুমতি", () => {
  it("সেলার প্যাক করা অর্ডারে আর কোনো স্ট্যাটাস দিতে পারে না", () => {
    expect(sellerNextStatuses("PACKED")).toEqual([]);
    expect(sellerNextStatuses("SHIPPED")).toEqual([]);
    expect(sellerNextStatuses("DELIVERED")).toEqual([]);
  });

  it("সেলার DELIVERED, SHIPPED, RETURNED কোথাও অনুমোদিত নয়", () => {
    const allowed = Object.values(SELLER_TRANSITIONS).flat();
    expect(allowed).not.toContain("DELIVERED");
    expect(allowed).not.toContain("SHIPPED");
    expect(allowed).not.toContain("RETURNED");
    expect(allowed).not.toContain("REFUNDED");
  });

  it("সেলার PENDING অর্ডার কনফার্ম বা বাতিল করতে পারে", () => {
    expect(sellerNextStatuses("PENDING")).toEqual(["CONFIRMED", "CANCELLED"]);
  });

  it("সেলার প্ল্যাটফর্মের নিয়মের বাইরে যেতে পারে না", () => {
    for (const [from, statuses] of Object.entries(SELLER_TRANSITIONS)) {
      for (const status of statuses) {
        expect(ALLOWED_TRANSITIONS[from] ?? []).toContain(status);
      }
    }
  });
});

describe("কুরিয়ার স্ট্যাটাস ম্যাপিং", () => {
  it("ডেলিভারি কনফার্মেশন থেকে DELIVERED মেলে", () => {
    expect(shipmentStatusFromCourierText("Parcel delivered successfully")).toBe("DELIVERED");
    expect(shipmentStatusFromCourierText("আপনার পার্সেল পৌঁছে দেওয়া হয়েছে")).toBe("DELIVERED");
  });

  it("পিকআপ, ট্রানজিট ও আউট ফর ডেলিভারি আলাদা হয়", () => {
    expect(shipmentStatusFromCourierText("Parcel picked up")).toBe("PICKED_UP");
    expect(shipmentStatusFromCourierText("Received at Dhaka hub")).toBe("IN_TRANSIT");
    expect(shipmentStatusFromCourierText("Out for delivery today")).toBe("OUT_FOR_DELIVERY");
  });

  it("ব্যর্থ ডেলিভারি আর ফেরত আলাদা হয়", () => {
    expect(shipmentStatusFromCourierText("Delivery failed, customer refused")).toBe(
      "DELIVERY_FAILED"
    );
    expect(shipmentStatusFromCourierText("Parcel returned to merchant")).toBe("RETURNED");
  });

  it("স্ট্যাটাসের ক্রম পেছনে যায় না", () => {
    expect(SHIPMENT_STATUS_RANK.PENDING).toBeLessThan(SHIPMENT_STATUS_RANK.PICKED_UP);
    expect(SHIPMENT_STATUS_RANK.IN_TRANSIT).toBeLessThan(SHIPMENT_STATUS_RANK.DELIVERED);
  });
});

describe("changeOrderStatus — অনুমোদন", () => {
  it("forced হলেও ডেলিভারি হওয়া অর্ডার বাতিল করা যায় না", async () => {
    mocks.prisma.order.findUnique.mockResolvedValue({
      id: "sub-1",
      parentId: "parent-1",
      sellerId: "seller-1",
      status: "DELIVERED",
    });

    const result = await changeOrderStatus({
      orderId: "sub-1",
      status: "CANCELLED",
      actor: { role: "SYSTEM", forced: true },
    });

    expect(result.ok).toBe(false);
    expect(mocks.prisma.$transaction).not.toHaveBeenCalled();
  });

  it("forced সামনের ধাপ শুধু লাফাতে পারে, সেলারের অনুমতি ছাড়া নয়", async () => {
    mocks.prisma.order.findUnique.mockResolvedValue({
      id: "sub-1",
      parentId: "parent-1",
      sellerId: "seller-1",
      status: "PACKED",
    });

    const blocked = await changeOrderStatus({
      orderId: "sub-1",
      status: "DELIVERED",
      actor: { role: "SELLER" },
    });

    expect(blocked.ok).toBe(false);
    expect(mocks.prisma.$transaction).not.toHaveBeenCalled();
  });
});
