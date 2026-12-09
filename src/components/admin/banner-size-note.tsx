"use client";

import { Info, Image as ImageIcon } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

/** ব্যানার বানানোর সাইজ/নিয়ম নিয়ে ছোট নোট — ফর্মের পাশে "নোট" বাটনে ক্লিক করলে খোলে */
export function BannerSizeNote() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <button
          type="button"
          className="flex h-9 items-center gap-1.5 rounded-md border border-dashed border-primary/50 px-3 text-xs font-medium text-primary transition-colors hover:bg-primary/5"
        >
          <Info className="size-4" />
          ব্যানার সাইজ নোট
        </button>
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>কোন সাইজে ব্যানার বানাবেন</DialogTitle>
          <DialogDescription>
            সব ডিভাইজে (মোবাইল, ট্যাব, ডেস্কটপ) ব্যানার পুরোটা সুন্দরভাবে দেখানোর নিয়ম
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 text-sm">
          <div className="flex items-start gap-2 rounded-lg bg-muted/50 p-3">
            <ImageIcon className="mt-0.5 size-4 shrink-0 text-primary" />
            <div>
              <p className="font-semibold">প্রস্তাবিত সাইজ: ১৫০০ × ৬০০ পিক্সেল (২.৫ : ১)</p>
              <p className="text-muted-foreground">
                ফাইল বড় হলে সর্বোচ্চ ২০০০ × ৮০০ (একই অনুপাত), ছোট হলে ১২৫০ × ৫০০।
              </p>
            </div>
          </div>

          <ul className="list-disc space-y-2 pl-5 text-muted-foreground">
            <li>
              হিরোতে ছবি তার নিজের অনুপাতেই পুরো প্রস্থ জুড়ে বসে — তাই কোনও ডিভাইজে কেটে যায় না।
              সব ব্যানারে <span className="font-medium text-foreground">একই ২.৫ : ১ অনুপাত</span> রাখুন,
              নাহলে স্লাইড বদলানোর সময় উচ্চতা লাফ দেয়।
            </li>
            <li>
              মোবাইলে (৩৬০–৪০০ px চওড়া স্ক্রিন) ব্যানার প্রায় ১৪০ px উঁচু হয়ে যায় — তাই লেখা
              বড়, মোটা ও কম রাখুন। ১৮ px-এর ছোট লেখা মোবাইলে পড়া যাবে না।
            </li>
            <li>
              লোগো/লেখা কিনার থেকে অন্তত <span className="font-medium text-foreground">৫০ px ভেতরে</span>{" "}
              রাখুন, ডান-বাঁয়ে ফাঁকা মার্জিন রাখলে ছোট স্ক্রিনে কিছু কাটা পড়ে না।
            </li>
            <li>
              সেরা ফলাফল: বাঁ দিকে লেখা, ডান দিকে প্রোডাক্ট/ফোনের ছবি — ডান দিকের অংশ মোবাইলে
              সবচেয়ে ছোট দেখায়।
            </li>
            <li>ছবি JPG বা WebP দিন, ৫০০ KB-এর নিচে — পেজ দ্রুত লোড হবে।</li>
            <li>
              আপলোড করলে ক্রপ বক্সে ছবিটা ২.৫ : ১-এ কাটা হয় — বক্সের ভেতরে যা থাকবে ঠিক তাই সাইটে
              দেখাবে। খুব বড় ছবি দিলে জুম করে কিনারা ঠিক করুন।
            </li>
            <li>
              স্লাইড কত সেকেন্ড পর পর বদলাবে তা নিচের “স্লাইডার গতি” থেকে ঠিক করুন।
            </li>
          </ul>
        </div>
      </DialogContent>
    </Dialog>
  );
}
