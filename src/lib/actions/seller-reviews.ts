"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { sellerReviewMetaKey } from "@/lib/seller-reviews";

export type ReviewActionState = {
  errors?: Record<string, string[]>;
  message?: string;
};

async function requireSeller() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const profile = await prisma.sellerProfile.findUnique({
    where: { userId: session.user.id },
    include: { shop: true },
  });

  if (!profile || profile.status !== "APPROVED" || profile.deletedAt || !profile.shop) {
    redirect("/access-denied");
  }

  return profile;
}

async function ownedReview(reviewId: string, sellerId: string) {
  return prisma.review.findFirst({
    where: {
      id: reviewId,
      product: { sellerId, deletedAt: null },
    },
    select: { id: true },
  });
}

type StoredMeta = {
  replies?: Record<string, { message: string; createdAt: string }>;
  reports?: Record<string, { reason: string; createdAt: string }>;
};

function readMeta(value: unknown): StoredMeta {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const row = value as Record<string, unknown>;
  return {
    replies:
      row.replies && typeof row.replies === "object" && !Array.isArray(row.replies)
        ? (row.replies as StoredMeta["replies"])
        : {},
    reports:
      row.reports && typeof row.reports === "object" && !Array.isArray(row.reports)
        ? (row.reports as StoredMeta["reports"])
        : {},
  };
}

async function saveMeta(sellerId: string, meta: StoredMeta) {
  const key = sellerReviewMetaKey(sellerId);
  const setting = await prisma.siteSetting.findUnique({ where: { key } });

  if (setting) {
    await prisma.siteSetting.update({
      where: { key },
      data: { value: meta as Prisma.InputJsonValue },
    });
  } else {
    await prisma.siteSetting.create({
      data: { key, value: meta as Prisma.InputJsonValue },
    });
  }
}

export async function replyToSellerReview(
  _prevState: ReviewActionState,
  formData: FormData
): Promise<ReviewActionState> {
  const profile = await requireSeller();
  const reviewId = String(formData.get("reviewId") ?? "").trim();
  const message = String(formData.get("message") ?? "").trim();

  if (!reviewId) return { errors: { message: ["রিভিউ খুঁজে পাওয়া যায়নি"] } };
  if (message.length < 2) {
    return { errors: { message: ["রিপ্লাই কমপক্ষে ২ অক্ষরের হতে হবে"] } };
  }
  if (message.length > 1000) {
    return { errors: { message: ["রিপ্লাই ১০০০ অক্ষরের মধ্যে রাখুন"] } };
  }

  const review = await ownedReview(reviewId, profile.id);
  if (!review) return { errors: { message: ["এই রিভিউটি আপনার প্রোডাক্টের নয়"] } };

  const key = sellerReviewMetaKey(profile.id);
  const setting = await prisma.siteSetting.findUnique({ where: { key } });
  const meta = readMeta(setting?.value);
  meta.replies = {
    ...meta.replies,
    [reviewId]: { message, createdAt: new Date().toISOString() },
  };

  await saveMeta(profile.id, meta);
  revalidatePath("/seller/reviews");
  return { message: "রিপ্লাই সংরক্ষণ হয়েছে।" };
}

export async function reportFakeSellerReview(
  _prevState: ReviewActionState,
  formData: FormData
): Promise<ReviewActionState> {
  const profile = await requireSeller();
  const reviewId = String(formData.get("reviewId") ?? "").trim();
  const reason = String(formData.get("reason") ?? "").trim();

  if (!reviewId) return { errors: { reason: ["রিভিউ খুঁজে পাওয়া যায়নি"] } };
  if (reason.length < 3) {
    return { errors: { reason: ["রিপোর্টের কারণ কমপক্ষে ৩ অক্ষরের হতে হবে"] } };
  }
  if (reason.length > 500) {
    return { errors: { reason: ["কারণ ৫০০ অক্ষরের মধ্যে রাখুন"] } };
  }

  const review = await ownedReview(reviewId, profile.id);
  if (!review) return { errors: { reason: ["এই রিভিউটি আপনার প্রোডাক্টের নয়"] } };

  const key = sellerReviewMetaKey(profile.id);
  const setting = await prisma.siteSetting.findUnique({ where: { key } });
  const meta = readMeta(setting?.value);
  meta.reports = {
    ...meta.reports,
    [reviewId]: { reason, createdAt: new Date().toISOString() },
  };

  await saveMeta(profile.id, meta);
  revalidatePath("/seller/reviews");
  return { message: "ফেক রিভিউ রিপোর্ট জমা হয়েছে।" };
}
