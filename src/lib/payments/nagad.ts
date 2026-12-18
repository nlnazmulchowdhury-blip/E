export function isNagadConfigured() {
  return Boolean(process.env.NAGAD_MERCHANT_ID && process.env.NAGAD_MERCHANT_PRIVATE_KEY);
}

export async function nagadCreatePayment(): Promise<never> {
  throw new Error("Nagad integration not configured");
}

export async function nagadVerifyPayment(): Promise<never> {
  throw new Error("Nagad integration not configured");
}