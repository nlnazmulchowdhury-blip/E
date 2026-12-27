export const ORDER_FLOW = [
  "PENDING",
  "CONFIRMED",
  "PROCESSING",
  "PACKED",
  "SHIPPED",
  "DELIVERED",
] as const;

export type FlowStatus = (typeof ORDER_FLOW)[number];
export type OrderStatus = FlowStatus | "CANCELLED" | "RETURNED" | "REFUNDED";

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  PENDING: "পেন্ডিং",
  CONFIRMED: "নিশ্চিত হয়েছে",
  PROCESSING: "প্রস্তুত হচ্ছে",
  PACKED: "প্যাক করা হয়েছে",
  SHIPPED: "পাঠানো হয়েছে",
  DELIVERED: "পৌঁছে গেছে",
  CANCELLED: "বাতিল",
  RETURNED: "ফেরত",
  REFUNDED: "টাকা ফেরত",
};

// পেমেন্টের কাঁচা এনাম ("COD", "PENDING") ব্যবহারকারীকে দেখানো বন্ধ করতে লেবেল
// অর্ডার লিস্ট ও অর্ডার ডিটেইল একই ম্যাপ ব্যবহার করে
export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  COD: "ক্যাশ অন ডেলিভারি",
  BKASH: "বিকাশ",
  NAGAD: "নগদ",
  SSLCOMMERZ: "কার্ড/অনলাইন",
};

export const PAYMENT_STATUS_LABELS: Record<string, string> = {
  PENDING: "পেমেন্ট বাকি",
  PAID: "পরিশোধিত",
  FAILED: "ব্যর্থ",
  REFUNDED: "ফেরত দেওয়া হয়েছে",
};

// স্ট্যাটাস-বদল বাটনের লেবেল (সেলার ও অ্যাডমিন UI-তে একই)
export const TRANSITION_LABELS: Record<string, string> = {
  CONFIRMED: "কনফার্ম করুন",
  PROCESSING: "প্রসেসিং-এ নিন",
  PACKED: "প্যাক করেছেন",
  SHIPPED: "পাঠিয়ে দিন",
  DELIVERED: "ডেলিভারড করুন",
  CANCELLED: "বাতিল করুন",
  RETURNED: "রিটার্ন",
  REFUNDED: "রিফান্ড",
};

// সাব-অর্ডারের অনুমোদিত স্ট্যাটাস ট্রানজিশন (প্ল্যাটফর্ম/অ্যাডমিন নিয়ম)
export const ALLOWED_TRANSITIONS: Record<string, OrderStatus[]> = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["PROCESSING", "PACKED", "CANCELLED"],
  PROCESSING: ["PACKED"],
  PACKED: ["SHIPPED"],
  SHIPPED: ["DELIVERED", "RETURNED"],
  DELIVERED: ["RETURNED"],
  RETURNED: ["REFUNDED"],
  REFUNDED: [],
  CANCELLED: [],
};

// সেলার শুধু এই ধাপগুলো নিজে বদলাতে পারে। SHIPPED, DELIVERED, RETURNED,
// REFUNDED কেবল কুরিয়ার API বা অ্যাডমিন বদলায় — সেলার নিজে ডেলিভারি ঘোষণা করতে পারে না।
// বাতিল শুধু Pending/Confirmed-এ (ছবির নিয়ম: Cancelled খালি Pending/Confirmed থাকলে)।
export const SELLER_TRANSITIONS: Record<string, OrderStatus[]> = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["PROCESSING", "PACKED", "CANCELLED"],
  PROCESSING: [],
  PACKED: [],
  SHIPPED: [],
  DELIVERED: [],
  RETURNED: [],
  REFUNDED: [],
  CANCELLED: [],
};

export function sellerNextStatuses(status: string): OrderStatus[] {
  return SELLER_TRANSITIONS[status] ?? [];
}

export function isOrderClosedLike(status: string) {
  return ["CANCELLED", "RETURNED", "REFUNDED"].includes(status);
}

export function computeParentStatus(statuses: OrderStatus[]): OrderStatus {
  if (statuses.length === 0) return "PENDING";
  if (statuses.every((s) => s === "CANCELLED")) return "CANCELLED";
  if (statuses.every((s) => s === "REFUNDED")) return "REFUNDED";
  if (statuses.some((s) => s === "RETURNED")) return "RETURNED";
  const active = statuses.filter(
    (s): s is FlowStatus => ORDER_FLOW.includes(s as FlowStatus)
  );
  if (active.length === 0) return "CANCELLED";
  const minIndex = Math.min(...active.map((s) => ORDER_FLOW.indexOf(s)));
  return ORDER_FLOW[minIndex];
}
