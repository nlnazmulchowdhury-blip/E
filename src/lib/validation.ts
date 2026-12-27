import { z } from "zod";
import { STAFF_PERMISSION_KEYS } from "@/lib/staff-permissions";

// রেজিস্ট্রেশন ধাপ ১ — নাম আর ইমেইল/মোবাইল নম্বর (একই ঘরে)
export const registerStartSchema = z.object({
  name: z.string().min(2, "নাম কমপক্ষে ২ অক্ষরের হতে হবে").trim(),
  identifier: z.string().trim().min(5, "ইমেইল বা মোবাইল নম্বর দিন"),
});

// রেজিস্ট্রেশন ধাপ ৩ — OTP যাচাইয়ের পরে পাসওয়ার্ড
export const registerPasswordSchema = z
  .object({
    password: z
      .string()
      .min(6, "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে")
      .regex(/[a-zA-Z]/, "পাসওয়ার্ডে অন্তত একটি ইংরেজি অক্ষর থাকতে হবে")
      .regex(/[0-9]/, "পাসওয়ার্ডে অন্তত একটি সংখ্যা থাকতে হবে"),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: "পাসওয়ার্ড দুটি মিলছে না",
    path: ["confirmPassword"],
  });

export const loginSchema = z.object({
  email: z.email("সঠিক ইমেইল দিন"),
  password: z.string().min(1, "পাসওয়ার্ড দিন"),
});

export const reviewSchema = z.object({
  rating: z.coerce.number().int().min(1, "রেটিং দিন").max(5),
  comment: z.string().trim().optional(),
});

export const categorySchema = z.object({
  name: z.string().min(2, "ক্যাটাগরির নাম দিন").trim(),
  description: z.string().trim().optional(),
  parentId: z.string().optional().or(z.literal("")),
});

const optionalPrice = z.union([
  z.coerce.number().positive("সঠিক দাম দিন"),
  z.literal(""),
]);

export const productSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(3, "প্রোডাক্টের নাম দিন (কমপক্ষে ৩ অক্ষর)")
      .max(255, "প্রোডাক্টের নাম সর্বোচ্চ ২৫৫ অক্ষর হতে পারবে"),
    sku: z.string().trim().max(60, "SKU সর্বোচ্চ ৬০ অক্ষর").optional().or(z.literal("")),
    description: z.string().min(10, "বিবরণ দিন (কমপক্ষে ১০ অক্ষর)").trim(),
    price: z.coerce.number().positive("সঠিক দাম দিন"),
    // খালি রাখা বৈধ — আগে "" কে undefined বানিয়ে coerce.number(NaN) হত,
    // তাই পুরনো দাম না দিলে "আগের দাম দিন" এরর দিয়ে প্রোডাক্টই তৈরি হত না
    compareAtPrice: optionalPrice.optional(),
    weight: z.preprocess(
      (v) => (v === "" || v === null || v === undefined ? undefined : Number(v)),
      z.number().min(0, "সঠিক ওজন দিন").optional()
    ),
    categoryId: z.string().min(1, "ক্যাটাগরি নির্বাচন করুন"),
    stock: z.preprocess(
      (v) => (v === "" || v === null || v === undefined ? undefined : v),
      z.coerce.number("স্টক দিন").int("পূর্ণ সংখ্যা দিন").min(0, "স্টক ০ বা তার বেশি হতে হবে")
    ),
    imageUrls: z
      .string()
      .min(1, "অন্তত একটি ছবির লিংক দিন")
      .refine(
        (v) =>
          v
            .split(/\r?\n/)
            .map((s) => s.trim())
            .filter(Boolean)
            .every((u) => /^(https?:\/\/|\/(?!\/))/i.test(u)),
        { message: "প্রতিটি ছবির লিংক http(s):// বা / দিয়ে শুরু হতে হবে, প্রতি লাইনে একটি" }
      ),
    // দারাজ স্টাইলের ঐচ্ছিক তথ্য — না দিলেও প্রোডাক্ট তৈরি হয়
    highlights: z.string().max(500, "হাইলাইটস সর্বোচ্চ ৫০০ অক্ষর").optional().or(z.literal("")),
    videoUrl: z.string().trim().max(500).optional().or(z.literal("")),
    promotionImageUrl: z.string().trim().max(500).optional().or(z.literal("")),
    promotionLongImageUrl: z.string().trim().max(500).optional().or(z.literal("")),
    packageLength: z.preprocess(
      (v) => (v === "" || v === null || v === undefined ? undefined : Number(v)),
      z.number().min(0, "সঠিক মাপ দিন").max(10000).optional()
    ),
    packageWidth: z.preprocess(
      (v) => (v === "" || v === null || v === undefined ? undefined : Number(v)),
      z.number().min(0, "সঠিক মাপ দিন").max(10000).optional()
    ),
    packageHeight: z.preprocess(
      (v) => (v === "" || v === null || v === undefined ? undefined : Number(v)),
      z.number().min(0, "সঠিক মাপ দিন").max(10000).optional()
    ),
    dangerousGoods: z.string().optional(),
    warrantyType: z.string().trim().max(30).optional().or(z.literal("")),
    warrantyDuration: z.string().trim().max(30).optional().or(z.literal("")),
    warrantyPolicy: z.string().trim().max(500).optional().or(z.literal("")),
    returnPolicy: z.string().trim().max(500).optional().or(z.literal("")),
    isFlashSale: z.string().optional(),
    flashSalePrice: optionalPrice.optional(),
    // অ্যাডমিন ফর্মে "নিষ্ক্রিয়" অপশনও আছে — INACTIVE বাদ দিলে বাছাই করে সেভ করলে ফেল করত
    status: z.enum(["PENDING", "APPROVED", "INACTIVE"]),
  })
  .refine(
    (d) =>
      !d.videoUrl || /^(https?:\/\/|\/(?!\/))/i.test(d.videoUrl),
    { message: "ভিডিওর লিংক http(s):// বা / দিয়ে শুরু হতে হবে", path: ["videoUrl"] }
  )
  .refine(
    (d) =>
      !d.promotionImageUrl || /^(https?:\/\/|\/(?!\/))/i.test(d.promotionImageUrl),
    { message: "ছবির লিংক http(s):// বা / দিয়ে শুরু হতে হবে", path: ["promotionImageUrl"] }
  )
  .refine(
    (d) =>
      !d.promotionLongImageUrl || /^(https?:\/\/|\/(?!\/))/i.test(d.promotionLongImageUrl),
    { message: "ছবির লিংক http(s):// বা / দিয়ে শুরু হতে হবে", path: ["promotionLongImageUrl"] }
  )
  .refine((d) => !d.isFlashSale || typeof d.flashSalePrice === "number", {
    message: "ফ্ল্যাশ সেল চালু করলে ফ্ল্যাশ সেল দাম দিতে হবে",
    path: ["flashSalePrice"],
  });

export const shopUsernameSchema = z
  .string()
  .trim()
  .min(1, "ইউজারনেম দিন")
  .max(30, "ইউজারনেম সর্বোচ্চ ৩০ অক্ষর হতে পারবে")
  .regex(
    /^[A-Za-z0-9._-]+$/,
    "ইউজারনেমে স্পেস বা অবৈধ অক্ষর দেওয়া যাবে না — শুধু ইংরেজি অক্ষর, সংখ্যা, _ . - দিন"
  );

export const sellerApplicationSchema = z.object({
  shopName: z.string().min(3, "শপের নাম দিন (কমপক্ষে ৩ অক্ষর)").trim(),
  username: z
    .string()
    .trim()
    .max(30, "ইউজারনেম সর্বোচ্চ ৩০ অক্ষর হতে পারবে")
    .optional()
    .or(z.literal("")),
  description: z
    .string()
    .min(20, "শপের বিবরণ দিন (কমপক্ষে ২০ অক্ষর)")
    .trim(),
  phone: z
    .string()
    .regex(/^01[0-9]{9}$/, "সঠিক মোবাইল নম্বর দিন (যেমন: 01700000000)")
    .optional()
    .or(z.literal("")),
  address: z
    .string()
    .trim()
    .max(300, "ঠিকানা সর্বোচ্চ ৩০০ অক্ষর হতে পারবে")
    .optional()
    .or(z.literal("")),
  bankName: z.string().trim().optional(),
  bankAccountName: z.string().trim().optional(),
  bankAccountNo: z.string().trim().optional(),
  bkashNumber: z
    .string()
    .regex(/^01[0-9]{9}$/, "সঠিক বিকাশ নম্বর দিন")
    .optional()
    .or(z.literal("")),
});

export const withdrawalSchema = z.object({
  amount: z.coerce
    .number()
    .positive("সঠিক পরিমাণ দিন")
    .min(100, "সর্বনিম্ন ১০০ টাকা তুলতে পারবেন"),
  method: z.enum(["BKASH", "NAGAD", "ROCKET", "UPAY", "BANK"], { message: "পদ্ধতি নির্বাচন করুন" }),
});

export const checkoutSchema = z.object({
  addressId: z.string().min(1, "ডেলিভারি ঠিকানা নির্বাচন করুন"),
  deliveryMethod: z.enum(["STANDARD", "EXPRESS"], {
    message: "ডেলিভারি মেথড নির্বাচন করুন",
  }),
  paymentMethod: z.enum(["COD", "BKASH", "NAGAD", "EPS", "SSLCOMMERZ"]),
  couponCode: z.string().trim().optional().or(z.literal("")),
  note: z.string().trim().optional(),
});

const optionalNumber = z.preprocess(
  (v) => (v === "" || v === null || v === undefined ? undefined : Number(v)),
  z.number().min(0, "সঠিক পরিমাণ দিন").optional()
);

export const couponSchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(3, "কুপন কোড দিন (কমপক্ষে ৩ অক্ষর)")
      .max(20, "সর্বোচ্চ ২০ অক্ষর"),
    type: z.enum(["PERCENT", "FIXED"], { message: "টাইপ নির্বাচন করুন" }),
    value: z.coerce.number({ message: "সঠিক পরিমাণ দিন" }).positive("সঠিক পরিমাণ দিন"),
    minOrderAmount: optionalNumber,
    maxUses: z.preprocess(
      (v) => (v === "" || v === null || v === undefined ? undefined : Number(v)),
      z.number().int("পূর্ণ সংখ্যা দিন").min(1, "সর্বনিম্ন ১").optional()
    ),
    startsAt: z.string().trim().optional().or(z.literal("")),
    endsAt: z.string().trim().optional().or(z.literal("")),
    isActive: z.string().optional(),
  })
  .superRefine((d, ctx) => {
    if (d.type === "PERCENT" && d.value > 100) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["value"],
        message: "শতাংশ ১০০-এর বেশি হতে পারে না",
      });
    }
  });

export const bannerSchema = z.object({
  title: z.string().trim().max(120, "সর্বোচ্চ ১২০ অক্ষর").optional().or(z.literal("")),
  subtitle: z.string().trim().max(200, "সর্বোচ্চ ২০০ অক্ষর").optional().or(z.literal("")),
  imageUrl: z
    .string()
    .trim()
    .min(1, "ছবির লিংক দিন")
    .regex(/^(https?:\/\/|\/(?!\/))/i, "ছবির লিংক http(s):// বা / দিয়ে শুরু হতে হবে"),
  linkUrl: z.string().trim().optional().or(z.literal("")),
  position: z.enum(["HERO", "STRIP", "PROMO"], { message: "পজিশন নির্বাচন করুন" }),
  sortOrder: z.coerce.number().int("পূর্ণ সংখ্যা দিন").min(0, "০ বা তার বেশি দিন"),
  isActive: z.string().optional(),
});

export const staffSchema = z.object({
  name: z.string().trim().min(2, "নাম কমপক্ষে ২ অক্ষরের হতে হবে").max(60, "সর্বোচ্চ ৬০ অক্ষর"),
  email: z.string().trim().email("সঠিক ইমেইল দিন"),
  password: z
    .string()
    .min(6, "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে")
    .regex(/[a-zA-Z]/, "পাসওয়ার্ডে অন্তত একটি ইংরেজি অক্ষর থাকতে হবে")
    .regex(/[0-9]/, "পাসওয়ার্ডে অন্তত একটি সংখ্যা থাকতে হবে"),
  permissions: z.array(z.enum(STAFF_PERMISSION_KEYS)).default([]),
});

export const staffPermissionsSchema = staffSchema.pick({ permissions: true });

export const adminRequestSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(5, "কারণ কমপক্ষে ৫ অক্ষরের হতে হবে")
    .max(500, "সর্বোচ্চ ৫০০ অক্ষর"),
});

export const siteSettingsSchema = z.object({
  siteName: z.string().trim().min(2, "সাইটের নাম দিন (কমপক্ষে ২ অক্ষর)").max(60, "সর্বোচ্চ ৬০ অক্ষর"),
  siteTagline: z.string().trim().max(120, "সর্বোচ্চ ১২০ অক্ষর").optional().or(z.literal("")),
  supportPhone: z.string().trim().max(30, "সর্বোচ্চ ৩০ অক্ষর").optional().or(z.literal("")),
  supportEmail: z.string().trim().max(60, "সর্বোচ্চ ৬০ অক্ষর").optional().or(z.literal("")),
  orderPhone: z
    .string()
    .trim()
    .regex(/^01\d{9}$/, "সঠিক মোবাইল নম্বর দিন (যেমন: 01700000000)")
    .optional()
    .or(z.literal("")),
  announcement: z.string().trim().max(200, "সর্বোচ্চ ২০০ অক্ষর").optional().or(z.literal("")),
  showFlashSale: z.string().optional(),
  showNewArrivals: z.string().optional(),
  showBestRated: z.string().optional(),
  footerTagline: z.string().trim().max(200, "সর্বোচ্চ ২০০ অক্ষর").optional().or(z.literal("")),
  footerHotline: z.string().trim().max(40, "সর্বোচ্চ ৪০ অক্ষর").optional().or(z.literal("")),
  footerEmail: z.string().trim().max(80, "সর্বোচ্চ ৮০ অক্ষর").optional().or(z.literal("")),
  footerAddress: z.string().trim().max(120, "সর্বোচ্চ ১২০ অক্ষর").optional().or(z.literal("")),
  footerPaymentMethods: z.string().trim().max(120, "সর্বোচ্চ ১২০ অক্ষর").optional().or(z.literal("")),
  footerCopyright: z.string().trim().max(120, "সর্বোচ্চ ১২০ অক্ষর").optional().or(z.literal("")),
  footerShowQuickLinks: z.string().optional(),
  footerShowCustomerService: z.string().optional(),
  footerShowContact: z.string().optional(),
  footerShowPaymentMethods: z.string().optional(),
  paymentBkash: z.string().optional(),
  paymentNagad: z.string().optional(),
  paymentRocket: z.string().optional(),
  paymentUpay: z.string().optional(),
  paymentBank: z.string().optional(),
});

export const paymentSetupSchema = z.object({
  bkashNumber: z
    .string()
    .trim()
    .regex(/^01\d{9}$/, "সঠিক বিকাশ নম্বর দিন (যেমন: 01700000000)")
    .optional()
    .or(z.literal("")),
  nagadNumber: z
    .string()
    .trim()
    .regex(/^01\d{9}$/, "সঠিক নগদ নম্বর দিন (যেমন: 01700000000)")
    .optional()
    .or(z.literal("")),
  rocketNumber: z
    .string()
    .trim()
    .regex(/^01\d{9}$/, "সঠিক রকেট নম্বর দিন (যেমন: 01700000000)")
    .optional()
    .or(z.literal("")),
  upayNumber: z
    .string()
    .trim()
    .regex(/^01\d{9}$/, "সঠিক উপায় নম্বর দিন (যেমন: 01700000000)")
    .optional()
    .or(z.literal("")),
  bankName: z.string().trim().max(60, "সর্বোচ্চ ৬০ অক্ষর").optional().or(z.literal("")),
  bankAccountName: z.string().trim().max(60, "সর্বোচ্চ ৬০ অক্ষর").optional().or(z.literal("")),
  bankAccountNo: z.string().trim().max(40, "সর্বোচ্চ ৪০ অক্ষর").optional().or(z.literal("")),
  epsMerchantId: z.string().trim().max(120, "সর্বোচ্চ ১২০ অক্ষর").optional().or(z.literal("")),
  epsStoreId: z.string().trim().max(120, "সর্বোচ্চ ১২০ অক্ষর").optional().or(z.literal("")),
  epsUsername: z.string().trim().max(120, "সর্বোচ্চ ১২০ অক্ষর").optional().or(z.literal("")),
  epsPassword: z.string().trim().max(120, "সর্বোচ্চ ১২০ অক্ষর").optional().or(z.literal("")),
  epsHashKey: z.string().trim().max(200, "সর্বোচ্চ ২০০ অক্ষর").optional().or(z.literal("")),
  epsBaseUrl: z.string().trim().max(200, "সর্বোচ্চ ২০০ অক্ষর").optional().or(z.literal("")),
  epsLogo: z.string().trim().max(500, "সর্বোচ্চ ৫০০ অক্ষর").optional().or(z.literal("")),
  codLogo: z.string().trim().max(500, "সর্বোচ্চ ৫০০ অক্ষর").optional().or(z.literal("")),
  bkashLogo: z.string().trim().max(500, "সর্বোচ্চ ৫০০ অক্ষর").optional().or(z.literal("")),
  nagadLogo: z.string().trim().max(500, "সর্বোচ্চ ৫০০ অক্ষর").optional().or(z.literal("")),
});
