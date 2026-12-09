import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { PaymentMethodsForm } from "@/components/seller/payment-methods-form";
import { readVerifiedHistory, readVerifiedNumbers } from "@/lib/payment-otp";

export const dynamic = "force-dynamic";

export const metadata = { title: "পেমেন্ট মেথড" };

export default async function SellerPaymentMethodsPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const profile = await prisma.sellerProfile.findUnique({
    where: { userId: session.user.id },
  });
  if (!profile || profile.status !== "APPROVED") redirect("/access-denied");

  const verified = await readVerifiedNumbers(profile.id);
  const history = await readVerifiedHistory(profile.id);

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold">পেমেন্ট মেথড</h1>
      <PaymentMethodsForm
        methods={{
          bkashNumber: profile.bkashNumber,
          nagadNumber: profile.nagadNumber,
          rocketNumber: profile.rocketNumber,
          upayNumber: profile.upayNumber,
          bankName: profile.bankName,
          bankAccountName: profile.bankAccountName,
          bankAccountNo: profile.bankAccountNo,
        }}
        verified={verified}
        savedNumbers={history}
      />
    </div>
  );
}
