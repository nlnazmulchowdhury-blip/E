// পুরোনো সব ছবি (ডেটাবেসের /api/images/... ও বাইরের http লিংক) Cloudinary-তে তুলে
// ডেটাবেসের URL গুলো Cloudinary URL দিয়ে বদলে দেয়।
// চালান: npm run images:migrate-cloudinary

import { readFile } from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();

if (!cloudName || !apiKey || !apiSecret) {
  console.error("CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET দরকার।");
  process.exit(1);
}

const uploaded = new Map();

function safeSegment(value) {
  return (
    String(value)
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "unknown"
  );
}

function sellerFolder(product) {
  const shop = product?.seller?.shop;
  const owner = shop?.username || shop?.slug;
  return owner
    ? `temobay/sellers/${safeSegment(owner)}/products`
    : "temobay/admin/products";
}

async function uploadBuffer(buffer, mimeType, filename, folder) {
  const timestamp = Math.floor(Date.now() / 1000);
  const params = { folder, timestamp };
  const toSign = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join("&");
  const signature = createHash("sha1")
    .update(`${toSign}${apiSecret}`)
    .digest("hex");

  const body = new FormData();
  body.append("file", new Blob([buffer], { type: mimeType }), filename);
  body.append("api_key", apiKey);
  body.append("timestamp", String(timestamp));
  body.append("folder", folder);
  body.append("signature", signature);

  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`,
    { method: "POST", body, signal: AbortSignal.timeout(60_000) }
  );
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.secure_url) {
    throw new Error(data?.error?.message || `Cloudinary ${res.status}`);
  }
  return data.secure_url;
}

function extensionFromType(mimeType) {
  if (mimeType.includes("png")) return "png";
  if (mimeType.includes("webp")) return "webp";
  if (mimeType.includes("gif")) return "gif";
  if (mimeType.includes("svg")) return "svg";
  return "jpg";
}

async function uploadSourceUrl(url, folder) {
  if (!url || typeof url !== "string") return url;
  if (!url.startsWith("/") && !/^https?:\/\//i.test(url)) return url;
  if (url.startsWith("https://res.cloudinary.com/")) return url;

  const cacheKey = `${folder}:${url}`;
  if (uploaded.has(cacheKey)) return uploaded.get(cacheKey);

  try {
    let buffer;
    let mimeType = "image/jpeg";
    let filename = "image.jpg";

    if (url.startsWith("/api/images/")) {
      const id = url.slice("/api/images/".length).split(/[?#]/)[0];
      const asset = await prisma.mediaAsset.findUnique({
        where: { id },
        select: { data: true, mimeType: true },
      });
      if (!asset) throw new Error("MediaAsset পাওয়া যায়নি");
      buffer = Buffer.from(asset.data);
      mimeType = asset.mimeType;
      filename = `${id}.${extensionFromType(mimeType)}`;
    } else if (url.startsWith("/")) {
      const filePath = path.join(process.cwd(), "public", url.split(/[?#]/)[0]);
      buffer = await readFile(filePath);
      const ext = path.extname(filePath).slice(1) || "jpg";
      filename = path.basename(filePath);
      mimeType =
        ext === "png" ? "image/png" :
        ext === "webp" ? "image/webp" :
        ext === "gif" ? "image/gif" :
        ext === "svg" ? "image/svg+xml" : "image/jpeg";
    } else {
      const res = await fetch(url, { signal: AbortSignal.timeout(45_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const type = res.headers.get("content-type") || "";
      mimeType = type.startsWith("image/") ? type.split(";")[0] : "image/jpeg";
      buffer = Buffer.from(await res.arrayBuffer());
      const pathname = new URL(url).pathname;
      const base = path.basename(pathname) || "remote";
      filename = /\.(jpe?g|png|webp|gif|svg)$/i.test(base)
        ? base
        : `${base}.${extensionFromType(mimeType)}`;
    }

    const cloudUrl = await uploadBuffer(buffer, mimeType, filename, folder);
    uploaded.set(cacheKey, cloudUrl);
    console.log(`✓ ${url} → ${cloudUrl}`);
    return cloudUrl;
  } catch (e) {
    console.error(`✗ ${url} — ${e.message}`);
    return url;
  }
}

async function migrateUrlField(model, field, rows, folderFor) {
  let changed = 0;
  for (const row of rows) {
    const oldUrl = row[field];
    if (!oldUrl) continue;
    const folder = typeof folderFor === "function" ? folderFor(row) : folderFor;
    const newUrl = await uploadSourceUrl(oldUrl, folder);
    if (newUrl !== oldUrl) {
      await prisma[model].update({ where: { id: row.id }, data: { [field]: newUrl } });
      changed++;
    }
  }
  return changed;
}

async function migrateOptionImages(options, folderFor) {
  if (!options || typeof options !== "object") return options;
  let changed = false;
  const next = Array.isArray(options) ? [...options] : { ...options };

  if (Array.isArray(next)) {
    for (let i = 0; i < next.length; i++) {
      if (typeof next[i] === "string") {
        const url = await uploadSourceUrl(next[i], folderFor());
        if (url !== next[i]) {
          next[i] = url;
          changed = true;
        }
      } else {
        const child = await migrateOptionImages(next[i], folderFor);
        if (child !== next[i]) {
          next[i] = child;
          changed = true;
        }
      }
    }
  } else {
    for (const key of Object.keys(next)) {
      if (typeof next[key] === "string") {
        const url = await uploadSourceUrl(next[key], folderFor());
        if (url !== next[key]) {
          next[key] = url;
          changed = true;
        }
      } else if (next[key] && typeof next[key] === "object") {
        const child = await migrateOptionImages(next[key], folderFor);
        if (child !== next[key]) {
          next[key] = child;
          changed = true;
        }
      }
    }
  }
  return changed ? next : options;
}

async function main() {
  const summary = {};

  const productImages = await prisma.productImage.findMany({
    include: { product: { include: { seller: { include: { shop: true } } } } },
  });
  summary.productImages = await migrateUrlField(
    "productImage",
    "url",
    productImages,
    (row) => sellerFolder(row.product)
  );

  const products = await prisma.product.findMany({
    where: { optionImages: { not: null } },
    include: { seller: { include: { shop: true } } },
  });
  summary.optionImages = 0;
  for (const p of products) {
    const next = await migrateOptionImages(p.optionImages, () => sellerFolder(p));
    if (next !== p.optionImages) {
      await prisma.product.update({ where: { id: p.id }, data: { optionImages: next } });
      summary.optionImages++;
    }
  }

  const shops = await prisma.shop.findMany({
    select: { id: true, slug: true, logoUrl: true, bannerUrl: true },
  });
  const shopFolder = (shop) =>
    `temobay/sellers/${safeSegment(shop.username || shop.slug)}/shops`;
  summary.shopLogos = await migrateUrlField("shop", "logoUrl", shops, shopFolder);
  summary.shopBanners = await migrateUrlField("shop", "bannerUrl", shops, shopFolder);

  const banners = await prisma.banner.findMany({
    select: { id: true, imageUrl: true },
  });
  summary.banners = await migrateUrlField(
    "banner",
    "imageUrl",
    banners,
    "temobay/admin/banners"
  );

  const categories = await prisma.category.findMany({
    where: { imageUrl: { not: null } },
    select: { id: true, imageUrl: true },
  });
  summary.categories = await migrateUrlField(
    "category",
    "imageUrl",
    categories,
    "temobay/admin/categories"
  );

  const users = await prisma.user.findMany({
    where: { avatarUrl: { not: null } },
    select: { id: true, avatarUrl: true },
  });
  summary.avatars = await migrateUrlField(
    "user",
    "avatarUrl",
    users,
    "temobay/admin/avatars"
  );

  console.log("\nMigration summary:", summary);
  console.log("Unique uploaded URLs:", uploaded.size);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
