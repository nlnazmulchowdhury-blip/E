import { prisma } from "@/lib/prisma";

export type ReviewReply = {
  message: string;
  createdAt: string;
};

export type ReviewReport = {
  reason: string;
  createdAt: string;
};

export type SellerReviewMeta = {
  replies: Record<string, ReviewReply>;
  reports: Record<string, ReviewReport>;
};

export function sellerReviewMetaKey(sellerId: string) {
  return `seller-review-meta:${sellerId}`;
}

function objectRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

export async function getSellerReviewMeta(sellerId: string): Promise<SellerReviewMeta> {
  const setting = await prisma.siteSetting.findUnique({
    where: { key: sellerReviewMetaKey(sellerId) },
  });
  const value = objectRecord(setting?.value);
  const repliesRaw = objectRecord(value.replies);
  const reportsRaw = objectRecord(value.reports);

  const replies: Record<string, ReviewReply> = {};
  for (const [reviewId, entry] of Object.entries(repliesRaw)) {
    const row = objectRecord(entry);
    if (typeof row.message === "string") {
      replies[reviewId] = {
        message: row.message,
        createdAt: typeof row.createdAt === "string" ? row.createdAt : "",
      };
    }
  }

  const reports: Record<string, ReviewReport> = {};
  for (const [reviewId, entry] of Object.entries(reportsRaw)) {
    const row = objectRecord(entry);
    if (typeof row.reason === "string") {
      reports[reviewId] = {
        reason: row.reason,
        createdAt: typeof row.createdAt === "string" ? row.createdAt : "",
      };
    }
  }

  return { replies, reports };
}
