export type PaymentGateway = "BKASH" | "NAGAD" | "EPS" | "SSLCOMMERZ";

export type PaymentInitResult = {
  ok: boolean;
  paymentUrl?: string;
  paymentId?: string;
  error?: string;
};

export type PaymentVerifyResult = {
  ok: boolean;
  transactionId?: string;
  amount?: number;
  status?: "COMPLETED" | "FAILED" | "CANCELLED" | "PENDING";
  error?: string;
  raw?: unknown;
};

export type RefundResult = {
  ok: boolean;
  refundTrxId?: string;
  error?: string;
};