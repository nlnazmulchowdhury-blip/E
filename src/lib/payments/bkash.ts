const BASE = () => (process.env.BKASH_BASE_URL || "https://tokenized.sandbox.bka.sh/v2/tokenized-checkout").replace(/\/$/, "");

type TokenCache = { token: string; expiresAt: number };
let tokenCache: TokenCache | null = null;

export function isBkashConfigured() {
  return Boolean(
    process.env.BKASH_APP_KEY &&
      process.env.BKASH_APP_SECRET &&
      process.env.BKASH_USERNAME &&
      process.env.BKASH_PASSWORD
  );
}

async function grantToken(): Promise<string> {
  if (tokenCache && tokenCache.expiresAt > Date.now() + 30_000) return tokenCache.token;
  const res = await fetch(`${BASE()}/auth/grant-token`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-App-Key": process.env.BKASH_APP_KEY || "",
      username: process.env.BKASH_USERNAME || "",
      password: process.env.BKASH_PASSWORD || "",
    },
    body: JSON.stringify({ app_key: process.env.BKASH_APP_KEY, app_secret: process.env.BKASH_APP_SECRET }),
  });
  const data = await res.json();
  if (!res.ok || !data?.id_token) throw new Error(data?.statusMessage || "bKash token grant failed");
  tokenCache = { token: data.id_token, expiresAt: Date.now() + (Number(data.expires_in) || 3600) * 1000 };
  return data.id_token;
}

export async function bkashCreatePayment(params: {
  amount: number;
  orderId: string;
  orderNumber: string;
  callbackUrl: string;
  payerReference?: string;
}): Promise<{ paymentId: string; bkashURL: string }> {
  const token = await grantToken();
  const res = await fetch(`${BASE()}/payment/create`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-App-Key": process.env.BKASH_APP_KEY || "",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      mode: "0001",
      payerReference: params.payerReference || params.orderId,
      callbackURL: params.callbackUrl,
      amount: params.amount.toFixed(2),
      currency: "BDT",
      intent: "sale",
      merchantInvoiceNumber: params.orderNumber,
    }),
  });
  const data = await res.json();
  if (!res.ok || !data?.paymentId || !data?.bkashURL) {
    throw new Error(data?.statusMessage || "bKash create payment failed");
  }
  return { paymentId: data.paymentId, bkashURL: data.bkashURL };
}

export async function bkashExecutePayment(paymentId: string) {
  const token = await grantToken();
  const res = await fetch(`${BASE()}/payment/execute`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-App-Key": process.env.BKASH_APP_KEY || "",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ paymentId }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.statusMessage || "bKash execute failed");
  return data;
}

export async function bkashQueryPayment(paymentId: string) {
  const token = await grantToken();
  const res = await fetch(`${BASE()}/payment/query/${encodeURIComponent(paymentId)}`, {
    method: "GET",
    headers: {
      "Content-Type": "application/json",
      "X-App-Key": process.env.BKASH_APP_KEY || "",
      Authorization: `Bearer ${token}`,
    },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.statusMessage || "bKash query failed");
  return data;
}

export async function bkashRefund(params: { paymentId: string; trxId: string; amount: number; reason?: string }) {
  const token = await grantToken();
  const res = await fetch(`${BASE()}/payment/refund`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-App-Key": process.env.BKASH_APP_KEY || "",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      paymentId: params.paymentId,
      trxId: params.trxId,
      amount: params.amount.toFixed(2),
      reason: params.reason || "refund",
      sku: "refund",
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.statusMessage || "bKash refund failed");
  return data;
}