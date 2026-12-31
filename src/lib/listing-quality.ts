export type ListingQuality = {
  score: number;
  tips: string[];
  label: "Excellent" | "Good" | "Poor";
};

type ProductLike = {
  title?: string | null;
  description?: string | null;
  price?: unknown;
  compareAtPrice?: unknown;
  weight?: unknown;
  sku?: string | null;
  colors?: string[] | null;
  sizes?: string[] | null;
  images?: { url?: string }[] | null;
};

export type ListingQualityLocale = "bn" | "en";

const TIPS = {
  bn: {
    title: "প্রোডাক্টের নাম বড় করুন",
    images: (n: number) => `ছবি আরো ${n}টা দিন (মোট ৫টা)`,
    description: "বিবরণ বড় করুন (কমপক্ষে ১০০ অক্ষর)",
    price: "সঠিক দাম দিন",
    compare: "MRP (আগের দাম) দিন — কাস্টমার ছাড় দেখবে",
    weight: "ওজন দিন — কুরিয়ার চার্জের জন্য",
    sku: "SKU দিন",
    variants: "কালার/সাইজ ভ্যারিয়েন্ট দিন",
    allDone: "চমৎকার! আর কিছু করার নেই",
  },
  en: {
    title: "Make the product name longer",
    images: (n: number) => `Add ${n} more images (5 in total)`,
    description: "Make the description longer (at least 100 characters)",
    price: "Enter a valid price",
    compare: "Add MRP (previous price) — customers will see the discount",
    weight: "Add weight — needed for courier charges",
    sku: "Add SKU",
    variants: "Add color/size variants",
    allDone: "Excellent! Nothing more to do",
  },
} as const;

export function listingQuality(
  product: ProductLike,
  locale: ListingQualityLocale = "bn"
): ListingQuality {
  const tipsText = TIPS[locale] ?? TIPS.bn;
  let score = 0;
  const tips: string[] = [];

  const title = (product.title ?? "").trim();
  if (title.length >= 3) score += 5;
  if (title.length >= 10) score += 5;
  if (title.length < 10) tips.push(tipsText.title);

  const images = product.images ?? [];
  const imgCount = images.filter((i) => i?.url).length;
  score += Math.min(5, imgCount) * 10;
  if (imgCount < 5) tips.push(tipsText.images(5 - imgCount));

  const desc = (product.description ?? "").trim();
  if (desc.length >= 10) score += 10;
  if (desc.length >= 50) score += 10;
  if (desc.length >= 100) score += 10;
  if (desc.length < 100) tips.push(tipsText.description);

  const price = Number(product.price);
  if (Number.isFinite(price) && price > 0) score += 5;
  else tips.push(tipsText.price);

  if (product.compareAtPrice != null && Number(product.compareAtPrice) > 0) score += 5;
  else tips.push(tipsText.compare);

  if (product.weight != null && Number(product.weight) > 0) score += 5;
  else tips.push(tipsText.weight);

  if (product.sku && String(product.sku).trim()) score += 5;
  else tips.push(tipsText.sku);

  const colors = product.colors ?? [];
  const sizes = product.sizes ?? [];
  if (colors.length > 0) score += 5;
  if (sizes.length > 0) score += 5;
  if (colors.length === 0 && sizes.length === 0) tips.push(tipsText.variants);

  if (score > 100) score = 100;

  const label: ListingQuality["label"] =
    score >= 90 ? "Excellent" : score >= 60 ? "Good" : "Poor";

  if (tips.length === 0) tips.push(tipsText.allDone);

  return { score, tips, label };
}
