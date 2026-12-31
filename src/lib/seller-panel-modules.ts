// ক্লায়েন্ট ও সার্ভার দুই দিকেই ব্যবহারযোগ্য — কোনো DB/সার্ভার কোড নেই

// সেলার প্যানেলের কোন কোন মেনু/ফিচার চালু থাকবে — অ্যাডমিন নিয়ন্ত্রণ করে
export const SELLER_PANEL_MODULES = [
  { key: "shop", label: "আমার শপ", group: "সাধারণ" },
  { key: "dashboard", label: "ড্যাশবোর্ড", group: "সাধারণ" },
  { key: "allProducts", label: "সব প্রোডাক্ট", group: "প্রোডাক্ট" },
  { key: "addProduct", label: "পণ্য যুক্ত করুন", group: "প্রোডাক্ট" },
  { key: "bulkUpload", label: "বাল্ক আপলোড", group: "প্রোডাক্ট" },
  { key: "orders", label: "অর্ডার", group: "অর্ডার ও শিপিং" },
  { key: "shipping", label: "শিপিং", group: "অর্ডার ও শিপিং" },
  { key: "returnOrders", label: "রিটার্ন অর্ডার", group: "অর্ডার ও শিপিং" },
  { key: "analytics", label: "অ্যানালিটিক্স", group: "সাধারণ" },
  { key: "earnings", label: "আয় ও ওয়ালেট", group: "ওয়ালেট" },
  { key: "transactions", label: "লেনদেন", group: "ওয়ালেট" },
  { key: "paymentMethods", label: "পেমেন্ট মেথড", group: "ওয়ালেট" },
  { key: "customers", label: "কাস্টমার", group: "কাস্টমার" },
  { key: "reviews", label: "রিভিউ ও রেটিং", group: "কাস্টমার" },
  { key: "marketing", label: "মার্কেটিং ও প্রমোশন", group: "মার্কেটিং" },
  { key: "coupons", label: "কুপন ও ডিসকাউন্ট", group: "মার্কেটিং" },
  { key: "ads", label: "সেলার অ্যাডস", group: "মার্কেটিং" },
  { key: "insights", label: "ইনসাইটস", group: "মার্কেটিং" },
  { key: "staff", label: "স্টাফ ম্যানেজমেন্ট", group: "অ্যাকাউন্ট" },
  { key: "settings", label: "সেটিংস", group: "অ্যাকাউন্ট" },
  { key: "notifications", label: "নোটিফিকেশন", group: "সাপোর্ট" },
  { key: "help", label: "হেল্প ও সাপোর্ট", group: "সাপোর্ট" },
] as const;

export type SellerPanelModuleKey = (typeof SELLER_PANEL_MODULES)[number]["key"];
