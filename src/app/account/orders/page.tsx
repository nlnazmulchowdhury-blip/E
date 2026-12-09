import Link from "next/link";
import { redirect } from "next/navigation";
import { PackageOpen } from "lucide-react";
import { auth } from "@/auth";
import { getOrders } from "@/lib/data";
import { OrderTrackingCard } from "@/components/orders/order-tracking-card";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export const metadata = { title: "আমার অর্ডার" };

export default async function OrdersPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const orders = await getOrders(session.user.id);

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <div className="mb-8">
        <h1 className="text-2xl font-bold">আমার অর্ডার</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {orders.length > 0
            ? `${orders.length}টি অর্ডার · প্রতিটির লাইভ স্টেটাস এক নজরে`
            : "আপনার সব অর্ডার এখানে জমা থাকবে"}
        </p>
      </div>

      {orders.length === 0 ? (
        <div className="flex flex-col items-center gap-4 rounded-xl border bg-card py-20 text-center">
          <PackageOpen className="size-16 text-muted-foreground" />
          <p className="text-muted-foreground">আপনার এখনো কোনো অর্ডার নেই</p>
          <Button asChild>
            <Link href="/categories">শপিং শুরু করুন</Link>
          </Button>
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2">
          {orders.map((order) => (
            <OrderTrackingCard key={order.id} order={order} />
          ))}
        </div>
      )}
    </div>
  );
}
