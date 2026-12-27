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

export function listingQuality(product: ProductLike): ListingQuality {
  let score = 0;
  const tips: string[] = [];

  const title = (product.title ?? "").trim();
  if (title.length >= 3) score += 5;
  if (title.length >= 10) score += 5;
  if (title.length < 10) tips.push("প্রোডাক্টের নাম বড় করুন");

  const images = product.images ?? [];
  const imgCount = images.filter((i) => i?.url).length;
  score += Math.min(5, imgCount) * 10;
  if (imgCount < 5) tips.push(`ছবি আরো ${5 - imgCount}টা দিন (মোট ৫টা)`);

  const desc = (product.description ?? "").trim();
  if (desc.length >= 10) score += 10;
  if (desc.length >= 50) score += 10;
  if (desc.length >= 100) score += 10;
  if (desc.length < 100) tips.push("বিবরণ বড় করুন (কমপক্ষে ১০০ অক্ষর)");

  const price = Number(product.price);
  if (Number.isFinite(price) && price > 0) score += 5;
  else tips.push("সঠিক দাম দিন");

  if (product.compareAtPrice != null && Number(product.compareAtPrice) > 0) score += 5;
  else tips.push("MRP (আগের দাম) দিন — কাস্টমার ছাড় দেখবে");

  if (product.weight != null && Number(product.weight) > 0) score += 5;
  else tips.push("ওজন দিন — কুরিয়ার চার্জের জন্য");

  if (product.sku && String(product.sku).trim()) score += 5;
  else tips.push("SKU দিন");

  const colors = product.colors ?? [];
  const sizes = product.sizes ?? [];
  if (colors.length > 0) score += 5;
  if (sizes.length > 0) score += 5;
  if (colors.length === 0 && sizes.length === 0)
    tips.push("কালার/সাইজ ভ্যারিয়েন্ট দিন");

  if (score > 100) score = 100;

  const label: ListingQuality["label"] =
    score >= 90 ? "Excellent" : score >= 60 ? "Good" : "Poor";

  if (tips.length === 0) tips.push("চমৎকার! আর কিছু করার নেই");

  return { score, tips, label };
}
