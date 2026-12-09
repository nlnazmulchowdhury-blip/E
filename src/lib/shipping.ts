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

export const SHIPMENT_STATUSES = [
  "PENDING",
  "PICKED_UP",
  "IN_TRANSIT",
  "DELIVERED",
  "RETURNED",
] as const;

export type ShipmentStatus = (typeof SHIPMENT_STATUSES)[number];

export const SHIPMENT_STATUS_LABELS: Record<ShipmentStatus, string> = {
  PENDING: "Pending",
  PICKED_UP: "Picked Up",
  IN_TRANSIT: "In Transit",
  DELIVERED: "Delivered",
  RETURNED: "Returned",
};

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
