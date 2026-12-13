export type ShippingProvider = "PATHOA" | "STEADFAST" | "REDX" | "INHOUSE";

export const SHIPPING_INTEGRATIONS: {
  value: Exclude<ShippingProvider, "INHOUSE">;
  label: string;
  description: string;
}[] = [
  {
    value: "PATHOA",
    label: "Pathao Integration",
    description: "Pathao-এর মাধ্যমে পিকআপ ও ডেলিভারি",
  },
  {
    value: "STEADFAST",
    label: "Steadfast Integration",
    description: "Steadfast কুরিয়ার দিয়ে শিপমেন্ট",
  },
  {
    value: "REDX",
    label: "RedX Integration",
    description: "RedX-এর মাধ্যমে ডেলিভারি",
  },
];

export const SHIPPING_PROVIDERS: { value: ShippingProvider; label: string }[] = [
  { value: "INHOUSE", label: "In-house" },
  { value: "PATHOA", label: "Pathao" },
  { value: "STEADFAST", label: "Steadfast" },
  { value: "REDX", label: "RedX" },
];

// কুরিয়ার স্ট্যাটাস — Shipment.status কলামটি String, তাই নতুন মান যোগে
// ডেটাবেস বদলাতে হয় না
export const SHIPMENT_STATUSES = [
  "PENDING",
  "PICKED_UP",
  "IN_TRANSIT",
  "OUT_FOR_DELIVERY",
  "DELIVERY_FAILED",
  "DELIVERED",
  "RETURNED",
] as const;

export type ShipmentStatus = (typeof SHIPMENT_STATUSES)[number];

export const SHIPMENT_STATUS_LABELS: Record<ShipmentStatus, string> = {
  PENDING: "পিকআপের অপেক্ষায়",
  PICKED_UP: "কুরিয়ার পিকআপ করেছে",
  IN_TRANSIT: "পথে আছে",
  OUT_FOR_DELIVERY: "ডেলিভারির জন্য বেরিয়েছে",
  DELIVERY_FAILED: "ডেলিভারি ব্যর্থ",
  DELIVERED: "ডেলিভারি সম্পন্ন",
  RETURNED: "ফেরত এসেছে",
};

// সামনে এগোনোর ক্রম — পেছনে ফেরা আটকাতে ব্যবহৃত
export const SHIPMENT_STATUS_RANK: Record<ShipmentStatus, number> = {
  PENDING: 0,
  PICKED_UP: 1,
  IN_TRANSIT: 2,
  OUT_FOR_DELIVERY: 3,
  DELIVERY_FAILED: 4,
  DELIVERED: 5,
  RETURNED: 5,
};

// কুরিয়ারের ট্র্যাকিং মেসেজ থেকে আমাদের স্ট্যাটাস বের করা (বাংলা/ইংরেজি দুই-ই)
export function shipmentStatusFromCourierText(text: string): ShipmentStatus | null {
  const value = text.toLowerCase();
  const has = (...words: string[]) => words.some((word) => value.includes(word));

  if (has("cancel", "বাতিল")) return null;
  if (has("return", "ফেরত", "rts", "returned to merchant")) return "RETURNED";
  if (has("failed", "ব্যর্থ", "refused", "গ্রহণ করেনি", "ধরা যায়নি")) return "DELIVERY_FAILED";
  if (has("out for delivery", "out to deliver", "ডেলিভারির জন্য", "বিতরণে")) {
    return "OUT_FOR_DELIVERY";
  }
  if (has("delivered", "ডেলিভার", "পৌঁছে", "গ্রহণ করেছেন")) return "DELIVERED";
  if (has("picked", "pickup", "পিকআপ", "সংগ্রহ")) return "PICKED_UP";
  if (has("transit", "hub", "হাব", "received", "রিসিভ", "পথে", "sorting", "মধ্যে")) {
    return "IN_TRANSIT";
  }
  if (has("created", "placed", "তৈরি", "প্লেস", "booking", "বুক")) return "PENDING";
  return null;
}

// RedX-এর /parcel/info endpoint থেকে পাওয়া status কোড → আমাদের ShipmentStatus
// RedX status: pickup_pending, pickup_requested, pickup_assigned, pending,
// picked_up, pickup_done, received_at_hub, in_transit, delivery-in-progress,
// delivered, returned, failed, refused ইত্যাদি
export function redxStatusToShipmentStatus(status: string | null | undefined): ShipmentStatus | null {
  if (!status) return null;
  const value = status.toLowerCase().replace(/[-_\s]+/g, "");
  if (value.includes("deliver")) return "DELIVERED";
  if (value.includes("return")) return "RETURNED";
  if (value.includes("fail") || value.includes("refuse")) return "DELIVERY_FAILED";
  if (value.includes("outfordelivery") || value.includes("deliveryinprogress")) {
    return "OUT_FOR_DELIVERY";
  }
  if (value.includes("intransit") || value.includes("receivedathub") || value.includes("hub")) {
    return "IN_TRANSIT";
  }
  if (value.includes("pickedup") || value.includes("pickupdone")) return "PICKED_UP";
  if (
    value.includes("pickup") ||
    value.includes("pending") ||
    value.includes("created") ||
    value.includes("placed") ||
    value.includes("booking")
  ) {
    return "PENDING";
  }
  return null;
}

export function isTerminalShipmentStatus(status: string) {
  return status === "DELIVERED" || status === "RETURNED";
}

export function shippingProviderLabel(provider: string | null) {
  return SHIPPING_PROVIDERS.find((item) => item.value === provider)?.label ?? "—";
}

// ===== অ্যাডমিন-নিয়ন্ত্রিত ডেলিভারি API (কুরিয়ার) =====
// অ্যাডমিন /admin/shipping থেকে কুরিয়ার যোগ/এডিট করে API তথ্য দেয়; সেলার শুধু
// সক্রিয় কুরিয়ারগুলোর মধ্য থেকে বেছে নিয়ে অর্ডার পাঠায়।
export type DeliveryCourier = {
  id: string; // Shipment.partner-এ এই আইডিই সেভ হয়
  name: string;
  apiBaseUrl: string;
  apiKey: string;
  storeId: string;
  active: boolean;
  createdAt: string;
};

// সেটিংসে কিছু না থাকলে এই ডিফল্ট তালিকাই ব্যবহৃত হয়
export const DEFAULT_DELIVERY_COURIERS: DeliveryCourier[] = [
  {
    id: "PATHOA",
    name: "Pathao",
    apiBaseUrl: "https://api-hermes.pathao.com",
    apiKey: "",
    storeId: "",
    active: true,
    createdAt: "",
  },
  {
    id: "STEADFAST",
    name: "Steadfast",
    apiBaseUrl: "https://portal.packzy.com/api/v1",
    apiKey: "",
    storeId: "",
    active: true,
    createdAt: "",
  },
  {
    id: "REDX",
    name: "RedX",
    apiBaseUrl: "https://openapi.redx.com.bd/v1.0.0-beta",
    apiKey: "",
    storeId: "",
    active: true,
    createdAt: "",
  },
  {
    id: "INHOUSE",
    name: "In-house (নিজস্ব ডেলিভারি)",
    apiBaseUrl: "",
    apiKey: "",
    storeId: "",
    active: true,
    createdAt: "",
  },
];

export function courierLabel(
  partner: string | null,
  couriers: { id: string; name: string }[]
) {
  if (!partner) return "—";
  return couriers.find((courier) => courier.id === partner)?.name ?? shippingProviderLabel(partner);
}

export function generateTrackingCode(partner: string) {
  const prefix =
    partner.replace(/[^A-Za-z0-9]/g, "").slice(0, 3).toUpperCase().padEnd(3, "X") || "TBL";
  const year = new Date().getFullYear();
  const random = Math.floor(100000 + Math.random() * 900000);
  return `${prefix}-${year}-${random}`;
}

export type ShippingIntegrationState = {
  connected: boolean;
  connectedAt: string | null;
};

export type ShippingHistoryEntry = {
  status: string;
  note: string;
  at: string;
};

export type ShipmentMeta = {
  cost: number;
  labelGeneratedAt: string | null;
  failedReason: string | null;
  history: ShippingHistoryEntry[];
};

export type SellerShippingMeta = {
  integrations: Record<string, ShippingIntegrationState>;
  shipments: Record<string, ShipmentMeta>;
};

export function emptySellerShippingMeta(): SellerShippingMeta {
  return { integrations: {}, shipments: {} };
}

export function emptyShipmentMeta(): ShipmentMeta {
  return { cost: 0, labelGeneratedAt: null, failedReason: null, history: [] };
}
