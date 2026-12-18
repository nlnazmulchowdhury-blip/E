export function isSslCommerzConfigured() {
  return Boolean(process.env.SSLCOMMERZ_STORE_ID && process.env.SSLCOMMERZ_STORE_PASSWORD);
}

export async function sslCommerzCreatePayment(): Promise<never> {
  throw new Error("SSLCommerz integration not configured");
}

export async function sslCommerzVerifyPayment(): Promise<never> {
  throw new Error("SSLCommerz integration not configured");
}