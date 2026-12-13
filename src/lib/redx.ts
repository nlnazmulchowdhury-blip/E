// RedX courier API helper — চার্জ হিসাব ও এরিয়া/পিকআপ স্টোর রিজলভ
export type RedxArea = { id: number; name: string; district_name?: string; division_name?: string };

export async function redxRequest<T>(
  baseUrl: string,
  token: string,
  path: string,
  init?: RequestInit
): Promise<T> {
  const res = await fetch(`${baseUrl.replace(/\/$/, "")}${path}`, {
    ...init,
    headers: {
      "API-ACCESS-TOKEN": `Bearer ${token}`,
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) throw new Error(`RedX ${path} failed: ${res.status}`);
  return (await res.json()) as T;
}

export async function redxPickupStores(baseUrl: string, token: string) {
  const data = await redxRequest<{ pickup_stores?: { id: number; area_id: number }[] }>(
    baseUrl,
    token,
    "/pickup/stores"
  );
  return data.pickup_stores ?? [];
}

export async function redxDeliveryAreas(baseUrl: string, token: string, districtName?: string) {
  const qs = districtName ? `?district_name=${encodeURIComponent(districtName)}` : "";
  const data = await redxRequest<{ areas?: RedxArea[] }>(baseUrl, token, `/areas${qs}`);
  return data.areas ?? [];
}

// পার্সেল তৈরি = কুরিয়ারে পিকআপ রিকোয়েস্ট পাঠানো
export type RedxParcelInput = {
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  deliveryAreaId: number;
  deliveryAreaName?: string;
  merchantInvoiceId: string;
  cashCollectionAmount: number;
  parcelWeight: number;
  value: number;
  itemName?: string;
  pickupStoreId?: number;
};

export async function redxCreateParcel(
  baseUrl: string,
  token: string,
  input: RedxParcelInput
): Promise<{ trackingId: string; parcelId: string | null }> {
  const data = await redxRequest<{
    tracking_id?: string;
    trackingId?: string;
    parcel_id?: string | number;
    id?: string | number;
  }>(baseUrl, token, "/parcel", {
    method: "POST",
    body: JSON.stringify({
      customer_name: input.customerName,
      customer_phone: input.customerPhone,
      customer_address: input.customerAddress,
      delivery_area: input.deliveryAreaName ?? "",
      delivery_area_id: input.deliveryAreaId,
      merchant_invoice_id: input.merchantInvoiceId,
      cash_collection_amount: input.cashCollectionAmount,
      parcel_weight: input.parcelWeight,
      value: input.value,
      parcel_details_json: [
        {
          name: input.itemName || "অর্ডার আইটেম",
          category: "General",
          value: input.value,
        },
      ],
      ...(input.pickupStoreId ? { pickup_store_id: input.pickupStoreId } : {}),
    }),
  });

  const trackingId = String(data.tracking_id ?? data.trackingId ?? "").trim();
  if (!trackingId) throw new Error("কুরিয়ার tracking id দেয়নি");
  const rawParcelId = data.parcel_id ?? data.id ?? null;
  return { trackingId, parcelId: rawParcelId == null ? null : String(rawParcelId) };
}

// পার্সেলের বর্তমান অবস্থা — RedX docs: track endpoint শুধু মেসেজ দেয়,
// status field পাওয়া যায় /parcel/info endpoint-এ। production-এ এটিই বিশ্বাসযোগ্য।
export type RedxParcelInfo = {
  status?: string | null;
  tracking_id?: string;
  [key: string]: unknown;
};

export async function redxParcelInfo(
  baseUrl: string,
  token: string,
  trackingId: string
): Promise<{ status: string | null; raw: RedxParcelInfo | null }> {
  try {
    const data = await redxRequest<RedxParcelInfo>(
      baseUrl,
      token,
      `/parcel/info/${encodeURIComponent(trackingId)}`
    );
    const status =
      (typeof data?.status === "string" && data.status.trim()) ||
      (typeof data?.parcel_status === "string" && (data as { parcel_status?: string }).parcel_status?.trim()) ||
      null;
    return { status, raw: data };
  } catch {
    // sandbox-এ /parcel/info অনেক সময় unreachable — তাই নীরবে null ফেরত
    return { status: null, raw: null };
  }
}

// অর্ডার কোথায় আছে — কুরিয়ার থেকে ট্র্যাকিং টাইমলাইন
export type RedxTrackingEvent = {
  message_en?: string;
  message_bn?: string;
  time?: string;
};

export async function redxTrackParcel(
  baseUrl: string,
  token: string,
  trackingId: string
): Promise<RedxTrackingEvent[]> {
  const data = await redxRequest<{ tracking?: RedxTrackingEvent[] }>(
    baseUrl,
    token,
    `/parcel/track/${encodeURIComponent(trackingId)}`
  );
  return data.tracking ?? [];
}

export async function redxCharge(
  baseUrl: string,
  token: string,
  params: { deliveryAreaId: number; pickupAreaId: number; weight: number; codAmount: number }
) {
  const qs = `?delivery_area_id=${params.deliveryAreaId}&pickup_area_id=${params.pickupAreaId}&weight=${params.weight}&cash_collection_amount=${params.codAmount}`;
  const data = await redxRequest<{ deliveryCharge?: number; codCharge?: number }>(
    baseUrl,
    token,
    `/charge/charge_calculator${qs}`
  );
  return {
    deliveryCharge: Number(data.deliveryCharge ?? 0),
    codCharge: Number(data.codCharge ?? 0),
  };
}