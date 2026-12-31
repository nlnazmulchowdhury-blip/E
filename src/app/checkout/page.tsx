import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { auth } from "@/auth";
import { getCart, getUserAddresses } from "@/lib/data";
import { prisma } from "@/lib/prisma";
import { getCodEligibility } from "@/lib/cod-eligibility";
import { isInsideDhaka } from "@/lib/delivery";
import { CheckoutForm } from "@/components/checkout/checkout-form";
import { OrderSummaryCard } from "@/components/checkout/order-summary-card";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const t = await getTranslations("Checkout");
  return { title: t("title") };
}

export default async function CheckoutPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const t = await getTranslations("Checkout");

  const [items, addresses] = await Promise.all([
    getCart(session.user.id),
    getUserAddresses(session.user.id),
  ]);

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-20 text-center">
        <h1 className="mb-2 text-2xl font-bold">{t("emptyTitle")}</h1>
        <p className="mb-6 text-sm text-muted-foreground">{t("emptyHint")}</p>
        <Button asChild>
          <Link href="/categories">{t("shop")}</Link>
        </Button>
      </div>
    );
  }

  const subtotal = items.reduce((sum, item) => {
    const unitPrice =
      item.product.isFlashSale && item.product.flashSalePrice
        ? Number(item.product.flashSalePrice)
        : Number(item.product.price);
    return sum + unitPrice * item.quantity;
  }, 0);

  const totalWeight = items.reduce(
    (sum, item) => sum + Number(item.product.weight ?? 0) * item.quantity,
    0
  );

  const allFreeDelivery = items.length > 0 && items.every((item) => item.product.freeDelivery);

  const defaultAddress = addresses.find((a) => a.isDefault) ?? addresses[0];

  const eligibility = await getCodEligibility({
    userId: session.user.id,
    cartTotal: subtotal,
  });
  const codBlocked = !eligibility.codAllowed;
  const advanceRequired = eligibility.advanceRequired;
  const isDhaka = isInsideDhaka(defaultAddress?.division);

  const summaryItems = items.map((item) => {
    const unitPrice =
      item.product.isFlashSale && item.product.flashSalePrice
        ? Number(item.product.flashSalePrice)
        : Number(item.product.price);
    return {
      id: item.id,
      image: item.product.images[0]?.url ?? "/placeholder.svg",
      title: item.product.title,
      quantity: item.quantity,
      lineTotal: unitPrice * item.quantity,
    };
  });

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <h1 className="mb-8 text-2xl font-bold">{t("title")}</h1>
      <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
        <CheckoutForm addresses={addresses} codBlocked={codBlocked} advanceRequired={advanceRequired} />
        <OrderSummaryCard items={summaryItems} subtotal={subtotal} isDhaka={isDhaka} totalWeight={totalWeight} initialDistrict={defaultAddress?.district ?? ""} allFreeDelivery={allFreeDelivery} />
      </div>
    </div>
  );
}