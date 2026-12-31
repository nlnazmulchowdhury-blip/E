"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { checkoutSchema } from "@/lib/validation";
import { stockOf, type InventoryRow } from "@/lib/inventory";
import { isInsideDhaka } from "@/lib/delivery";
import { getDeliveryCouriers } from "@/lib/delivery-couriers";
import { redxCharge, redxDeliveryAreas, redxPickupStores } from "@/lib/redx";
import { recordFeedback } from "@/lib/gorse";
import { getCodEligibility } from "@/lib/cod-eligibility";
import { findSellerVoucherByCode, sellerCouponSettingKey } from "@/lib/seller-coupons";
import { resolveSellerCouponStatus } from "@/lib/coupons";

export type CheckoutState = {
  errors?: Record<string, string[]>;
  message?: string;
};

const DELIVERY_PRICING = {
  STANDARD: { inside: 60, outside: 120 },
  EXPRESS: { inside: 120, outside: 200 },
} as const;

function generateOrderNumber() {
  const timestamp = Date.now().toString(36).toUpperCase();
  const random = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `SD-${timestamp}${random}`;
}

function effectivePrice(product: { price: unknown; isFlashSale: boolean; flashSalePrice?: unknown | null }) {
  return product.isFlashSale && product.flashSalePrice
    ? Number(product.flashSalePrice)
    : Number(product.price);
}

type TxClient = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];
type StockRow = InventoryRow & { id: string };

// Atomic stock decrement: কন্ডিশনাল updateMany (stock >= qty) — ফ্রন্টএন্ড কখনো স্টক কমায় না,
// ব্যর্থ হলে পুরো ট্রানজেকশন রোলব্যাক হয়
async function decrementStock(
  tx: TxClient,
  rows: StockRow[],
  variantId: string | null,
  quantity: number
) {
  if (variantId !== null) {
    const row = rows.find((r) => r.variantId === variantId);
    if (!row || row.stock < quantity) throw new Error("STOCK");
    const res = await tx.inventory.updateMany({
      where: { id: row.id, stock: { gte: quantity } },
      data: { stock: { decrement: quantity } },
    });
    if (res.count === 0) throw new Error("STOCK");
    return;
  }

  const variantRows = rows.filter((r) => r.variantId !== null);
  if (variantRows.length > 0) {
    let remaining = quantity;
    for (const row of variantRows) {
      if (remaining <= 0) break;
      const take = Math.min(row.stock, remaining);
      if (take > 0) {
        const res = await tx.inventory.updateMany({
          where: { id: row.id, stock: { gte: take } },
          data: { stock: { decrement: take } },
        });
        if (res.count === 0) throw new Error("STOCK");
        remaining -= take;
      }
    }
    if (remaining > 0) throw new Error("STOCK");
    return;
  }

  const row = rows.find((r) => r.variantId === null);
  if (!row || row.stock < quantity) throw new Error("STOCK");
  const res = await tx.inventory.updateMany({
    where: { id: row.id, stock: { gte: quantity } },
    data: { stock: { decrement: quantity } },
  });
  if (res.count === 0) throw new Error("STOCK");
}

export async function placeOrder(
  _prevState: CheckoutState,
  formData: FormData
): Promise<CheckoutState> {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }
  const userId = session.user.id;

  const parsed = checkoutSchema.safeParse({
    addressId: formData.get("addressId"),
    deliveryMethod: formData.get("deliveryMethod"),
    paymentMethod: formData.get("paymentMethod"),
    couponCode: formData.get("couponCode"),
    note: formData.get("note"),
  });

  if (!parsed.success) {
    return {
      errors: parsed.error.flatten().fieldErrors,
      message: "ফর্মে ভুল আছে",
    };
  }

  const { addressId, deliveryMethod, paymentMethod, couponCode, note } = parsed.data;
  // EPS শুধু ডেলিভারি চার্জ অগ্রিম নেয় — বাকি অংশ ডেলিভারিতে পরিশোধ
  const epsAdvance = paymentMethod === "EPS";

  // দুইবার অর্ডার বাতিল করা কাস্টমারের জন্য COD বন্ধ — ডেলিভারি চার্জ অগ্রিম দিতে হবে
  const cancelledCount = await prisma.order.count({
    where: {
      userId,
      parentId: null,
      status: "CANCELLED",
      statusHistory: { some: { changedByRole: "CUSTOMER" } },
    },
  });
  if (cancelledCount >= 2 && paymentMethod === "COD") {
    return {
      message:
        "আপনি দুইবার অর্ডার বাতিল করেছেন, তাই ক্যাশ অন ডেলিভারি বন্ধ। বিকাশে ডেলিভারি চার্জ অগ্রিম পরিশোধ করে অর্ডার করুন।",
    };
  }

  const [address, cartItems] = await Promise.all([
    prisma.address.findFirst({ where: { id: addressId, userId } }),
    prisma.cartItem.findMany({
      where: { userId },
      include: {
        product: { include: { inventory: true, seller: true } },
        variant: true,
      },
    }),
  ]);

  if (!address) {
    return { errors: { addressId: ["ঠিকানাটি পাওয়া যায়নি"] } };
  }
  // কুরিয়ার ডেলিভারির জন্য ঠিকানার সব তথ্য অবশ্যই থাকতে হবে
  if (
    !address.fullName?.trim() ||
    !address.phone?.trim() ||
    !address.division?.trim() ||
    !address.district?.trim() ||
    !address.thana?.trim() ||
    !address.addressLine?.trim()
  ) {
    return {
      errors: { addressId: ["কুরিয়ার ডেলিভারির জন্য নাম, ফোন, বিভাগ, জেলা, থানা ও সম্পূর্ণ ঠিকানা প্রয়োজন"] },
      message: "ঠিকানা সম্পূর্ণ নয় — কুরিয়ার ডেলিভারির জন্য সব তথ্য দিন",
    };
  }
  if (cartItems.length === 0) {
    return { message: "কার্ট খালি" };
  }

  for (const item of cartItems) {
    const stock = stockOf(item.product.inventory, item.variantId);
    if (item.product.status !== "APPROVED" || item.product.deletedAt || stock < item.quantity) {
      return {
        message: `"${item.product.title}" প্রোডাক্টের পর্যাপ্ত স্টক নেই`,
      };
    }
  }

  const unitPrices = new Map(cartItems.map((item) => [item.id, effectivePrice(item.product)]));
  const subtotal = cartItems.reduce(
    (sum, item) => sum + (unitPrices.get(item.id) ?? 0) * item.quantity,
    0
  );

  let discount = 0;
  let appliedCoupon: string | null = null;
  // সেলারের ভাউচার হলে ছাড় শুধু ওই সেলারের পণ্যের ওপর প্রযোজ্য
  let appliedSellerVoucher: { sellerId: string; couponId: string; code: string } | null = null;

  if (couponCode) {
    const coupon = await prisma.coupon.findUnique({ where: { code: couponCode.toUpperCase() } });
    const now = new Date();
    if (coupon) {
      const valid =
        coupon.isActive &&
        (!coupon.startsAt || coupon.startsAt <= now) &&
        (!coupon.endsAt || coupon.endsAt >= now) &&
        (!coupon.maxUses || coupon.usedCount < coupon.maxUses);
      if (!valid) {
        return { message: "কুপনটি অবৈধ বা মেয়াদোত্তীর্ণ" };
      }
      appliedCoupon = coupon.code;
    } else {
      // অ্যাডমিন কুপনে না পেলে সেলারের রেগুলার ভাউচার খুঁজি
      const found = await findSellerVoucherByCode(couponCode);
      if (!found || resolveSellerCouponStatus(found.coupon) !== "ACTIVE") {
        return { message: "কুপনটি অবৈধ বা মেয়াদোত্তীর্ণ" };
      }
      appliedSellerVoucher = {
        sellerId: found.sellerId,
        couponId: found.coupon.id,
        code: found.coupon.code,
      };
      appliedCoupon = found.coupon.code;
    }
  }

  if (appliedCoupon && !appliedSellerVoucher) {
    const coupon = await prisma.coupon.findUnique({ where: { code: appliedCoupon } });
    if (coupon) {
      if (coupon.minOrderAmount && subtotal < Number(coupon.minOrderAmount)) {
        return {
          message: `এই কুপন ব্যবহারের জন্য সর্বনিম্ন ${coupon.minOrderAmount} টাকার অর্ডার প্রয়োজন`,
        };
      }
      discount =
        coupon.type === "PERCENT"
          ? Math.round((subtotal * Number(coupon.value)) / 100)
          : Number(coupon.value);
      discount = Math.min(discount, subtotal);
    }
  }

  if (appliedSellerVoucher) {
    const found = await findSellerVoucherByCode(appliedSellerVoucher.code);
    const voucher = found?.coupon;
    if (!voucher) return { message: "কুপনটি অবৈধ বা মেয়াদোত্তীর্ণ" };
    const eligibleItems = cartItems.filter((item) => {
      if (item.product.sellerId !== appliedSellerVoucher.sellerId) return false;
      if (voucher.productId && item.product.id !== voucher.productId) return false;
      return true;
    });
    const sellerSubtotal = eligibleItems.reduce(
      (sum, item) => sum + (unitPrices.get(item.id) ?? 0) * item.quantity,
      0
    );
    if (sellerSubtotal <= 0) {
      const msg = voucher.productId && voucher.productTitle
        ? `এই ভাউচারটি শুধু "${voucher.productTitle}" প্রোডাক্টে প্রযোজ্য`
        : "এই ভাউচারটি শুধু এই সেলারের পণ্যে প্রযোজ্য";
      return { message: msg };
    }
    if (voucher.minOrderAmount != null && sellerSubtotal < voucher.minOrderAmount) {
      return {
        message: `এই কুপন ব্যবহারের জন্য সর্বনিম্ন ${voucher.minOrderAmount} টাকার অর্ডার প্রয়োজন`,
      };
    }
    discount =
      voucher.type === "PERCENT"
        ? Math.round((sellerSubtotal * Number(voucher.value)) / 100)
        : Number(voucher.value);
    if (voucher.type === "PERCENT" && voucher.maxDiscount != null) {
      discount = Math.min(discount, voucher.maxDiscount);
    }
    discount = Math.min(discount, sellerSubtotal);
  }

  const totalWeight = cartItems.reduce(
    (sum, item) => sum + Number(item.product.weight ?? 0) * item.quantity,
    0
  );
  // ওজন + ঠিকানা অনুযায়ী RedX থেকে চার্জ হিসাব; না পাওয়া গেলে ফিক্সড রেট
  const redx = await fetchDeliveryCharge(
    address.district,
    totalWeight,
    paymentMethod === "COD" ? subtotal : 0
  );
  const isDhaka = isInsideDhaka(address.division);
  const weightCharge =
    totalWeight > 0 ? totalWeight * (isDhaka ? 15 : 30) : 0;
  let redxFlat = false;
  // ১ কেজি বা তার কম হলে তুলনা অর্থহীন — RedX চার্জই পূর্ণ চার্জ ধরি
  if (redx.charge != null && totalWeight > 1) {
    const base = await fetchDeliveryCharge(
      address.district,
      1,
      paymentMethod === "COD" ? subtotal : 0
    );
    redxFlat = base.charge === redx.charge;
  }
  const weightAware = redx.charge != null && !redxFlat;
  let shippingCharge: number;
  if (weightAware) {
    shippingCharge =
      deliveryMethod === "EXPRESS" ? redx.charge! + 80 : redx.charge!;
  } else {
    const pricing = DELIVERY_PRICING[deliveryMethod];
    shippingCharge = isDhaka ? pricing.inside : pricing.outside;
  }
  let extraWeightCharge = weightAware ? 0 : weightCharge;
  // কার্টের সব পণ্যেই সেলার ফ্রি ডেলিভারি দিলে পুরো ডেলিভারি চার্জ ফ্রি
  if (cartItems.length > 0 && cartItems.every((item) => item.product.freeDelivery)) {
    shippingCharge = 0;
    extraWeightCharge = 0;
  }
  const total = subtotal + shippingCharge + extraWeightCharge - discount;

  // সার্ভার-সাইড COD/অগ্রিম যোগ্যতা যাচাই — ফ্রন্টএন্ড বাইপাস অসম্ভব
  const eligibility = await getCodEligibility({
    userId,
    cartTotal: subtotal,
    shippingCharge,
  });
  const advanceRequired = eligibility.advanceRequired || epsAdvance;
  if (!eligibility.codAllowed && paymentMethod === "COD") {
    return {
      message:
        eligibility.advanceRequired
          ? "এই অর্ডারটি নিশ্চিত করতে ডেলিভারি চার্জ অগ্রিম পরিশোধ করতে হবে।"
          : "ক্যাশ অন ডেলিভারি এই অর্ডারের জন্য উপলব্ধ নয়।",
    };
  }
  if (eligibility.advanceRequired && paymentMethod !== "BKASH" && paymentMethod !== "NAGAD" && paymentMethod !== "EPS") {
    return {
      message: "এই অর্ডারটি নিশ্চিত করতে ডেলিভারি চার্জ অগ্রিম পরিশোধ করতে হবে।",
    };
  }

  // কার্টের আইটেমগুলো Seller অনুযায়ী ভাগ — null = প্ল্যাটফর্মের নিজস্ব পণ্য
  const groups = new Map<string | null, typeof cartItems>();
  for (const item of cartItems) {
    const key = item.product.sellerId;
    const list = groups.get(key) ?? [];
    list.push(item);
    groups.set(key, list);
  }
  const groupKeys = [...groups.keys()];

  const groupSubtotals = new Map<string | null, number>();
  const groupDiscounts = new Map<string | null, number>();
  let remainingDiscount = discount;
  for (const key of groupKeys) {
    const gs = groups.get(key)!.reduce(
      (sum, item) => sum + (unitPrices.get(item.id) ?? 0) * item.quantity,
      0
    );
    groupSubtotals.set(key, gs);
    if (appliedSellerVoucher) {
      // সেলার ভাউচারের পুরো ছাড় শুধু ওই সেলারের সাব-অর্ডারে
      groupDiscounts.set(
        key,
        key === appliedSellerVoucher.sellerId ? Math.min(gs, discount) : 0
      );
      continue;
    }
    if (key === groupKeys[groupKeys.length - 1]) {
      groupDiscounts.set(key, Math.min(gs, remainingDiscount));
    } else {
      const share = Math.min(gs, Math.round((discount * gs) / subtotal));
      groupDiscounts.set(key, share);
      remainingDiscount -= share;
    }
  }

  let orderId: string;
  try {
    orderId = await prisma.$transaction(async (tx) => {
      const orderNumber = generateOrderNumber();
      const shippingAddress = `${address.addressLine}, ${address.thana}, ${address.district}${
        address.postalCode ? ` - ${address.postalCode}` : ""
      }, ${address.division}`;

      // Parent Order — কাস্টমার যা দেখে: নাম্বার, টোটাল, পেমেন্ট, ঠিকানা
      const parent = await tx.order.create({
        data: {
          orderNumber,
          userId,
          subtotal,
          shippingCharge,
          discount,
          total,
          deliveryMethod,
          paymentMethod,
          paymentStatus: "PENDING",
          advanceRequired,
          advancePaymentStatus: advanceRequired ? "PENDING" : "NOT_REQUIRED",
          advancePaymentAmount: advanceRequired ? shippingCharge : null,
          advancePaymentMethod: advanceRequired ? paymentMethod : null,
          codAmount: advanceRequired ? total - shippingCharge : total,
          couponCode: appliedCoupon,
          shippingName: address.fullName,
          shippingPhone: address.phone,
          shippingAddress,
          note: note || null,
          statusHistory: {
            create: {
              fromStatus: null,
              toStatus: "PENDING",
              changedByRole: "SYSTEM",
              note: "অর্ডার তৈরি হয়েছে",
            },
          },
        },
      });

      // Seller অনুযায়ী Sub-orders — প্রতিটি সেলার নিজের ডেলিভারি ও হিসাব আলাদা দেখে
      let subIndex = 0;
      const commissionRows: {
        orderId: string;
        orderItemId: string;
        sellerId: string;
        rate: number;
        amount: number;
      }[] = [];

      for (const key of groupKeys) {
        subIndex += 1;
        const groupItems = groups.get(key)!;
        const sub = await tx.order.create({
          data: {
            orderNumber: `${orderNumber}-${subIndex}`,
            parentId: parent.id,
            sellerId: key,
            userId,
            subtotal: groupSubtotals.get(key)!,
            discount: groupDiscounts.get(key)!,
            status: "PENDING",
            shipment: { create: { partner: "INHOUSE", status: "PENDING" } },
            statusHistory: {
              create: {
                fromStatus: null,
                toStatus: "PENDING",
                changedByRole: "SYSTEM",
                note: "সাব-অর্ডার তৈরি হয়েছে",
              },
            },
            items: {
              create: groupItems.map((item) => ({
                productId: item.productId,
                // Snapshot — নাম, দাম, ভ্যারিয়েন্ট, পরিমাণ সব অর্ডারে জমা থাকে
                title: item.product.title,
                price: unitPrices.get(item.id) ?? item.product.price,
                quantity: item.quantity,
                variantId: item.variantId,
                variantName: item.variant?.name ?? null,
                variantSku: item.variant?.sku ?? null,
                color: item.color ?? null,
                size: item.size ?? null,
                sellerId: item.product.sellerId,
              })),
            },
          },
          include: { items: true },
        });

        if (key) {
          const seller = groupItems[0].product.seller;
          const rate = seller ? Number(seller.commissionRate) : 0;
          for (const item of sub.items) {
            commissionRows.push({
              orderId: sub.id,
              orderItemId: item.id,
              sellerId: key,
              rate,
              amount: Math.round((Number(item.price) * item.quantity * rate) / 100),
            });
          }
        }
      }

      // Rule: স্টক শুধু ব্যাকএন্ডে, অ্যাটমিক কন্ডিশনাল আপডেটে
      for (const item of cartItems) {
        await decrementStock(tx, item.product.inventory, item.variantId, item.quantity);
      }

      try {
        await (tx as any).user?.update?.({
          where: { id: userId },
          data: { totalOrders: { increment: 1 } },
        });
      } catch {
        // ignore in tests
      }

      await tx.cartItem.deleteMany({ where: { userId } });

      // Rule: পেমেন্ট সফল হওয়ার আগে Paid নয় — সবসময় PENDING থেকে শুরু
      await tx.payment.create({
        data: {
          orderId: parent.id,
          method: paymentMethod,
          status: "PENDING",
          amount: advanceRequired ? shippingCharge : total,
        },
      });

      // আর্থিক লেনদেন লেজার (Transaction.reference ইউনিক — ইডেমপোটেন্সি)
      await tx.transaction.create({
        data: {
          reference: `pay-${parent.orderNumber}`,
          type: "PAYMENT",
          amount: advanceRequired ? shippingCharge : total,
          method: paymentMethod,
          status: "PENDING",
          description: `Order ${parent.orderNumber}`,
          orderId: parent.id,
          userId,
        },
      });

      // সেলার কমিশন (অর্ডার আইটেম প্রতি, ইউনিক — ডাবল কমিশন অসম্ভব)
      for (const row of commissionRows) {
        await tx.commission.create({ data: { ...row, status: "PENDING" } });
      }

      if (appliedCoupon && !appliedSellerVoucher) {
        await tx.coupon.update({
          where: { code: appliedCoupon },
          data: { usedCount: { increment: 1 } },
        });
      }

      if (appliedSellerVoucher) {
        // সেলারের ভাউচারের ব্যবহার সংখ্যা JSON-এর ভেতরে বাড়াই
        const key = sellerCouponSettingKey(appliedSellerVoucher.sellerId);
        const setting = await tx.siteSetting.findUnique({ where: { key } });
        if (Array.isArray(setting?.value)) {
          const next = (setting.value as unknown[]).map((entry) => {
            if (!entry || typeof entry !== "object") return entry;
            const row = entry as Record<string, unknown>;
            if (row.id !== appliedSellerVoucher!.couponId) return entry;
            return { ...row, usedCount: Number(row.usedCount ?? 0) + 1 };
          });
          await tx.siteSetting.update({
            where: { key },
            data: { value: next as Prisma.InputJsonValue },
          });
        }
      }

      return parent.id;
    });
  } catch (e) {
    if (e instanceof Error && e.message === "STOCK") {
      return { message: "পর্যাপ্ত স্টক নেই — কার্ট আবার চেক করুন" };
    }
    throw e;
  }

  for (const item of cartItems) {
    void recordFeedback(userId, item.productId, "purchase");
  }

  revalidatePath("/cart");
  revalidatePath("/account/orders");

  // অনলাইন পেমেন্ট মেথড হলে সরাসরি পেমেন্ট গেটওয়েতে পাঠাই
  if (paymentMethod === "BKASH") {
    const { initiateBkashPayment } = await import("@/lib/actions/payment");
    await initiateBkashPayment(orderId);
    return {} as any;
  }
  if (paymentMethod === "EPS") {
    const { initiateEpsPayment } = await import("@/lib/actions/payment");
    await initiateEpsPayment(orderId);
    return {} as any;
  }

  redirect(`/account/orders/${orderId}?placed=1`);
}

// চেকআউটে কাস্টমারের ঠিকানা + কার্টের মোট ওজন দিয়ে RedX API থেকে ডেলিভারি চার্জ হিসাব করে ফেরত দেয়
export async function fetchDeliveryCharge(
  district: string,
  weightKg: number,
  codAmount: number
): Promise<{ charge: number | null }> {
  try {
    const couriers = await getDeliveryCouriers();
    const courier = couriers.find((c) => c.id === "REDX" && c.active);
    if (!courier || !courier.apiKey) return { charge: null };

    const stores = await redxPickupStores(courier.apiBaseUrl, courier.apiKey);
    const store =
      (courier.storeId && stores.find((s) => String(s.id) === courier.storeId)) ||
      stores[0];
    if (!store) return { charge: null };

    let areas: Awaited<ReturnType<typeof redxDeliveryAreas>> = [];
    try {
      areas = await redxDeliveryAreas(courier.apiBaseUrl, courier.apiKey, district);
    } catch {
      areas = [];
    }
    if (areas.length === 0) {
      try {
        areas = await redxDeliveryAreas(courier.apiBaseUrl, courier.apiKey);
      } catch {
        areas = [];
      }
    }
    const area = areas[0];
    if (!area) return { charge: null };

    const { deliveryCharge, codCharge } = await redxCharge(
      courier.apiBaseUrl,
      courier.apiKey,
      {
        deliveryAreaId: area.id,
        pickupAreaId: store.area_id,
        weight: weightKg && weightKg > 0 ? weightKg : 1,
        codAmount,
      }
    );

    return { charge: deliveryCharge + codCharge };
  } catch {
    return { charge: null };
  }
}
