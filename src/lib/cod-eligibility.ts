import { prisma } from "@/lib/prisma";

export type CodEligibilityStatus =
  | "NORMAL"
  | "ADVANCE_DELIVERY_REQUIRED"
  | "RESTRICTED"
  | "ADMIN_OVERRIDE";

export const COD_THRESHOLD_DEFAULT = 1000;

export type CodEligibilityInput = {
  userId: string;
  cartTotal: number;
  shippingCharge?: number;
  threshold?: number;
};

export type CodEligibilityResult = {
  status: CodEligibilityStatus;
  codAllowed: boolean;
  advanceRequired: boolean;
  advanceAmount: number;
  allowedMethods: string[];
  reason?: string;
  customerResponsibleRejections: number;
};

function safeNumber(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

export class CodEligibilityService {
  static async check(input: CodEligibilityInput): Promise<CodEligibilityResult> {
    const threshold = input.threshold ?? COD_THRESHOLD_DEFAULT;
    const shippingCharge = safeNumber(input.shippingCharge);

    let user: any = null;
    try {
      user = await (prisma as any).user?.findUnique?.({
        where: { id: input.userId },
      });
    } catch {
      user = null;
    }

    // customer-responsible cancelled orders count
    let cancelledCount = 0;
    try {
      cancelledCount = await (prisma as any).order?.count?.({
        where: {
          userId: input.userId,
          parentId: null,
          status: "CANCELLED",
          statusHistory: { some: { changedByRole: "CUSTOMER" } },
        },
      });
    } catch {
      cancelledCount = 0;
    }

    const status: CodEligibilityStatus =
      (user?.codEligibilityStatus as CodEligibilityStatus) ?? "NORMAL";

    // admin override: allow COD
    if (status === "ADMIN_OVERRIDE" || user?.adminOverride === true) {
      return {
        status: "ADMIN_OVERRIDE",
        codAllowed: true,
        advanceRequired: false,
        advanceAmount: 0,
        allowedMethods: ["COD", "BKASH", "NAGAD", "EPS"],
        customerResponsibleRejections: cancelledCount,
      };
    }

    const hasRejection =
      cancelledCount >= 1 ||
      (user?.consecutiveCustomerRejections ?? 0) >= 1 ||
      (user?.customerRejectedOrders ?? 0) >= 1 ||
      status === "RESTRICTED" ||
      status === "ADVANCE_DELIVERY_REQUIRED" ||
      user?.advancePaymentRequired === true;

    // new customer: no successful deliveries / no orders
    const successfulDeliveries = safeNumber(user?.successfulDeliveries);
    const totalOrders = safeNumber(user?.totalOrders);
    const isNewCustomer = successfulDeliveries === 0 && totalOrders === 0;

    let advanceRequired = false;
    let codAllowed = true;

    if (hasRejection) {
      // restriction active: advance delivery charge mandatory, COD-only not allowed
      advanceRequired = true;
      codAllowed = false;
    } else if (isNewCustomer) {
      if (input.cartTotal > threshold) {
        advanceRequired = true;
        codAllowed = false;
      } else {
        advanceRequired = false;
        codAllowed = true;
      }
    } else {
      // normal customer: apply threshold
      if (input.cartTotal > threshold) {
        advanceRequired = true;
        codAllowed = false;
      } else {
        advanceRequired = false;
        codAllowed = true;
      }
    }

    // Note: per task, when advance is required, remaining amount is COD.
    // We still mark codAllowed for remainder only when advanceRequired? 
    // Keep codAllowed false for payment-method selection to force advance payment first.
    // But allow COD as remainder is handled at order level.

    const allowedMethods = advanceRequired
      ? ["BKASH", "NAGAD", "EPS"]
      : ["COD", "BKASH", "NAGAD", "EPS"];

    return {
      status: hasRejection
        ? "RESTRICTED"
        : advanceRequired
        ? "ADVANCE_DELIVERY_REQUIRED"
        : "NORMAL",
      codAllowed,
      advanceRequired,
      advanceAmount: advanceRequired ? shippingCharge : 0,
      allowedMethods,
      reason: hasRejection
        ? "customer_restricted"
        : advanceRequired
        ? "advance_delivery_required"
        : undefined,
      customerResponsibleRejections: cancelledCount,
    };
  }

  static async isCodBlocked(userId: string): Promise<boolean> {
    const res = await this.check({ userId, cartTotal: 0 });
    return !res.codAllowed;
  }
}

export async function getCodEligibility(
  input: CodEligibilityInput
): Promise<CodEligibilityResult> {
  return CodEligibilityService.check(input);
}