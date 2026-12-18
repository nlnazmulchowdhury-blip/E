import crypto from "crypto";
import { getSiteSetting, SITE_SETTING_KEYS } from "@/lib/site-settings";

type EpsConfig = {
  merchantId: string;
  storeId: string;
  username: string;
  password: string;
  hashKey: string;
  baseUrl: string;
};

type TokenCache = { token: string; expiresAt: number; fingerprint: string };
let tokenCache: TokenCache | null = null;

async function getEpsConfig(): Promise<EpsConfig> {
  const [merchantId, storeId, username, password, hashKey, baseUrl] = await Promise.all([
    getSiteSetting<string>(SITE_SETTING_KEYS.paymentEpsMerchantId),
    getSiteSetting<string>(SITE_SETTING_KEYS.paymentEpsStoreId),
    getSiteSetting<string>(SITE_SETTING_KEYS.paymentEpsUsername),
    getSiteSetting<string>(SITE_SETTING_KEYS.paymentEpsPassword),
    getSiteSetting<string>(SITE_SETTING_KEYS.paymentEpsHashKey),
    getSiteSetting<string>(SITE_SETTING_KEYS.paymentEpsBaseUrl),
  ]);
  return {
    merchantId: merchantId ?? process.env.EPS_MERCHANT_ID ?? "",
    storeId: storeId ?? process.env.EPS_STORE_ID ?? "",
    username: username ?? process.env.EPS_USERNAME ?? "",
    password: password ?? process.env.EPS_PASSWORD ?? "",
    hashKey: hashKey ?? process.env.EPS_HASH_KEY ?? "",
    baseUrl: (baseUrl ?? process.env.EPS_BASE_URL ?? "https://sandboxpgapi.eps.com.bd").replace(/\/$/, ""),
  };
}

export async function isEpsConfigured() {
  const c = await getEpsConfig();
  return Boolean(c.merchantId && c.storeId && c.username && c.password && c.hashKey);
}

function epsHash(message: string, key: string): string {
  return crypto
    .createHmac("sha512", Buffer.from(key, "utf8"))
    .update(message, "utf8")
    .digest("base64");
}

async function grantToken(): Promise<string> {
  const cfg = await getEpsConfig();
  const fingerprint = `${cfg.merchantId}|${cfg.storeId}|${cfg.username}|${cfg.password}|${cfg.hashKey}|${cfg.baseUrl}`;
  if (tokenCache && tokenCache.fingerprint === fingerprint && tokenCache.expiresAt > Date.now() + 30_000) {
    return tokenCache.token;
  }
  const userName = cfg.username;
  const password = cfg.password;
  const res = await fetch(`${cfg.baseUrl}/v1/Auth/GetToken`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-hash": epsHash(userName, cfg.hashKey),
    },
    body: JSON.stringify({ userName, password }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.token) {
    throw new Error(data?.errorMessage || data?.message || "EPS get token failed");
  }
  const expiresAt = data?.expireDate
    ? Date.parse(data.expireDate)
    : Date.now() + 30 * 60 * 1000;
  tokenCache = {
    token: data.token,
    expiresAt: Number.isFinite(expiresAt) ? expiresAt : Date.now() + 30 * 60 * 1000,
    fingerprint,
  };
  return data.token;
}

export async function epsCreatePayment(params: {
  amount: number;
  orderId: string;
  orderNumber: string;
  callbackUrl: string;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  customerAddress?: string;
}): Promise<{ transactionId: string; redirectURL: string; merchantTransactionId: string }> {
  const cfg = await getEpsConfig();
  const token = await grantToken();
  const merchantTransactionId = `EPS-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  const successUrl = `${params.callbackUrl}&result=success`;
  const failUrl = `${params.callbackUrl}&result=fail`;
  const cancelUrl = `${params.callbackUrl}&result=cancel`;

  const body = {
    merchantId: cfg.merchantId,
    storeId: cfg.storeId,
    merchantTransactionId,
    CustomerOrderId: params.orderNumber,
    transactionTypeId: 10,
    financialEntityId: 0,
    transitionStatusId: 0,
    totalAmount: params.amount,
    ipAddress: "127.0.0.1",
    version: "1",
    successUrl,
    failUrl,
    cancelUrl,
    customerName: params.customerName || "Customer",
    customerEmail: params.customerEmail || "customer@example.com",
    customerAddress: params.customerAddress || "N/A",
    customerAddress2: "",
    customerCity: "Dhaka",
    customerState: "Dhaka",
    customerPostcode: "1200",
    customerCountry: "BD",
    customerPhone: params.customerPhone || "01700000000",
    shipmentName: params.customerName || "Customer",
    shipmentAddress: params.customerAddress || "N/A",
    shipmentAddress2: "",
    shipmentCity: "Dhaka",
    shipmentState: "Dhaka",
    shipmentPostcode: "1200",
    shipmentCountry: "BD",
    valueA: params.orderId,
    valueB: "",
    valueC: "",
    valueD: "",
    shippingMethod: "NO",
    noOfItem: "1",
    productName: "Order",
    productProfile: "general",
    productCategory: "General",
    ProductList: [
      {
        ProductName: `Order ${params.orderNumber}`,
        NoOfItem: "1",
        ProductProfile: "general",
        ProductCategory: "General",
        ProductPrice: String(params.amount),
      },
    ],
  };

  const res = await fetch(`${cfg.baseUrl}/v1/EPSEngine/InitializeEPS`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-hash": epsHash(merchantTransactionId, cfg.hashKey),
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.RedirectURL) {
    throw new Error(data?.ErrorMessage || data?.message || "EPS initialize failed");
  }
  return {
    transactionId: data?.TransactionId || merchantTransactionId,
    redirectURL: data.RedirectURL,
    merchantTransactionId,
  };
}

export async function epsCheckStatus(merchantTransactionId: string) {
  const cfg = await getEpsConfig();
  const token = await grantToken();
  const url = `${cfg.baseUrl}/v1/EPSEngine/CheckMerchantTransactionStatus?merchantTransactionId=${encodeURIComponent(
    merchantTransactionId
  )}`;
  const res = await fetch(url, {
    method: "GET",
    headers: {
      "x-hash": epsHash(merchantTransactionId, cfg.hashKey),
      Authorization: `Bearer ${token}`,
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.ErrorMessage || data?.message || "EPS status check failed");
  }
  return data;
}
