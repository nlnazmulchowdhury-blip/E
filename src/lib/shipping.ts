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
