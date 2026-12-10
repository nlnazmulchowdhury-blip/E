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