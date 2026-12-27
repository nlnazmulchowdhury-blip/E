import { Eye, RotateCcw } from "lucide-react";
import { openSellerPanel, closeSellerPanel } from "@/lib/actions/admin-seller-view";
import { Button } from "@/components/ui/button";

// অ্যাডমিন প্যানেল থেকে সেলার প্যানেল খোলার বাটন
export function OpenSellerPanelButton({ sellerId }: { sellerId: string }) {
  return (
    <form action={openSellerPanel.bind(null, sellerId)}>
      <Button type="submit" size="sm" variant="outline">
        <Eye className="size-4" />
        সেলার প্যানেল
      </Button>
    </form>
  );
}

// সেলার প্যানেলের উপর দেখানো অ্যাডমিন বার
export function AdminSellerViewBar({ shopName }: { shopName: string }) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary bg-primary px-4 py-3 text-warning-hover">
      <p className="text-sm">
        <span className="font-semibold">অ্যাডমিন ভিউ:</span> আপনি <span className="font-semibold">{shopName}</span> শপের সেলার প্যানেলে আছেন। এখানে সব কিছু ম্যানেজ করতে পারবেন।
      </p>
      <form action={closeSellerPanel}>
        <Button type="submit" size="sm" variant="outline">
          <RotateCcw className="size-4" />
          অ্যাডমিন প্যানেলে ফিরুন
        </Button>
      </form>
    </div>
  );
}
