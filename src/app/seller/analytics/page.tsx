import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ComingSoon } from "@/components/seller/coming-soon";

export const dynamic = "force-dynamic";
export const metadata = { title: "Analytics" };

export default function SellerAnalyticsPage() {
  return (
    <div className="space-y-4">
      <Link
        href="/seller"
        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        ড্যাশবোর্ডে ফিরুন
      </Link>
      <ComingSoon title="Analytics" />
    </div>
  );
}
