// পুরোনো Cloudinary ছবিগুলো সেলার অনুযায়ী ফোল্ডারে সাজায়:
// temobay/products, temobay/shops → temobay/sellers/<username>/products|shops
// অ্যাডমিনের ছবি → temobay/admin/<purpose>
// চালান: node --env-file=.env scripts/organize-cloudinary-folders.mjs
// শুধু দেখতে চাইলে: DRY_RUN=1 node --env-file=.env scripts/organize-cloudinary-folders.mjs

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();
const dryRun = process.env.DRY_RUN === "1";

if (!cloudName || !apiKey || !apiSecret) {
  console.error("CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET দরকার।");
  process.exit(1);
}

const authHeader =
  "Basic " + Buffer.from(`${apiKey}:${apiSecret}`).toString("base64");

function safeSegment(value) {
  return (
    String(value)
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "unknown"
  );
}

// Res.cloudinary.com/<cloud>/image/upload/(v123/)?temobay/path/file.jpg
function parseCloudinaryUrl(url) {
  if (!url || !url.startsWith("https://res.cloudinary.com/")) return null;
  const match = url.match(
    /^https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/(?:v\d+\/)?([^?#]+)$/
  );
  if (!match) return null;
  const fullPath = decodeURIComponent(match[1]);
  if (!fullPath.startsWith("temobay/")) return null;
  const slash = fullPath.lastIndexOf("/");
  const filename = fullPath.slice(slash + 1);
  const dot = filename.lastIndexOf(".");
  const publicId = dot > 0 ? fullPath.slice(0, fullPath.length - (filename.length - dot)) : fullPath;
  const ext = dot > 0 ? filename.slice(dot) : "";
  const baseName = publicId.slice(publicId.lastIndexOf("/") + 1);
  return { publicId, baseName, ext };
}

const moved = new Map();
const folderSynced = new Set();

// ডাইনামিক ফোল্ডার মোডে rename করলে asset_folder মেটাডেটা বদলায় না — আলাদা করে সেট করি
async function setAssetFolder(publicId, folder) {
  const key = `${publicId}|${folder}`;
  if (folderSynced.has(key)) return true;
  if (dryRun) {
    console.log(`[dry] asset_folder ${publicId} → ${folder}`);
    return true;
  }
  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/resources/image/upload/${publicId}`,
    {
      method: "POST",
      headers: {
        authorization: authHeader,
        "content-type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({ asset_folder: folder }),
      signal: AbortSignal.timeout(45_000),
    }
  );
  const data = await res.json().catch(() => null);
  if (!res.ok || data?.error) {
    console.error(
      `✗ asset_folder ${publicId}: ${data?.error?.message || `Cloudinary ${res.status}`}`
    );
    return false;
  }
  folderSynced.add(key);
  return true;
}

async function ensureFolder(url, targetFolder) {
  if (!url) return url;
  if (moved.has(url)) return moved.get(url);
  const parsed = parseCloudinaryUrl(url);
  if (!parsed) return url;

  const toPublicId = `${targetFolder}/${parsed.baseName}`;
  if (parsed.publicId === toPublicId) {
    await setAssetFolder(toPublicId, targetFolder);
    moved.set(url, url);
    return url;
  }

  if (dryRun) {
    console.log(`[dry] ${parsed.publicId} → ${toPublicId}`);
    await setAssetFolder(toPublicId, targetFolder);
    return url;
  }

  const body = new FormData();
  body.append("from_public_id", parsed.publicId);
  body.append("to_public_id", toPublicId);
  body.append("overwrite", "false");

  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/rename`,
    {
      method: "POST",
      headers: { authorization: authHeader },
      body,
      signal: AbortSignal.timeout(45_000),
    }
  );
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.public_id) {
    console.error(
      `✗ ${parsed.publicId}: ${data?.error?.message || `Cloudinary ${res.status}`}`
    );
    moved.set(url, url);
    return url;
  }

  await setAssetFolder(toPublicId, targetFolder);
  const newUrl =
    data.secure_url ||
    `https://res.cloudinary.com/${cloudName}/image/upload/v${data.version}/${toPublicId}${parsed.ext}`;
  moved.set(url, newUrl);
  console.log(`✓ ${url} → ${newUrl}`);
  return newUrl;
}

async function migrateUrlField(model, field, rows, folderFor) {
  let changed = 0;
  for (const row of rows) {
    const oldUrl = row[field];
    if (!oldUrl) continue;
    const newUrl = await ensureFolder(oldUrl, folderFor(row));
    if (newUrl !== oldUrl) {
      await prisma[model].update({ where: { id: row.id }, data: { [field]: newUrl } });
      changed++;
    }
  }
  return changed;
}

async function migrateOptionImages(options, folderFor) {
  if (!options || typeof options !== "object") return options;
  const next = Array.isArray(options) ? [...options] : { ...options };
  let changed = false;
  for (const key of Object.keys(next)) {
    if (typeof next[key] === "string") {
      const url = await ensureFolder(next[key], folderFor());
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
  return changed ? next : options;
}

function productFolder(product) {
  const shop = product.seller?.shop;
  const owner = shop?.username || shop?.slug;
  return owner
    ? `temobay/sellers/${safeSegment(owner)}/products`
    : "temobay/admin/products";
}

async function main() {
  const summary = {};

  const productImages = await prisma.productImage.findMany({
    include: {
      product: {
        include: { seller: { include: { shop: true } } },
      },
    },
  });
  summary.productImages = await migrateUrlField(
    "productImage",
    "url",
    productImages,
    (row) => productFolder(row.product)
  );

  const products = await prisma.product.findMany({
    where: { optionImages: { not: null } },
    include: { seller: { include: { shop: true } } },
  });
  summary.optionImages = 0;
  for (const p of products) {
    const next = await migrateOptionImages(p.optionImages, () => productFolder(p));
    if (next !== p.optionImages) {
      await prisma.product.update({ where: { id: p.id }, data: { optionImages: next } });
      summary.optionImages++;
    }
  }

  const shops = await prisma.shop.findMany({
    select: { id: true, slug: true, username: true, logoUrl: true, bannerUrl: true },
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
    () => "temobay/admin/banners"
  );

  const categories = await prisma.category.findMany({
    where: { imageUrl: { not: null } },
    select: { id: true, imageUrl: true },
  });
  summary.categories = await migrateUrlField(
    "category",
    "imageUrl",
    categories,
    () => "temobay/admin/categories"
  );

  const users = await prisma.user.findMany({
    where: { avatarUrl: { not: null } },
    select: { id: true, avatarUrl: true },
  });
  summary.avatars = await migrateUrlField(
    "user",
    "avatarUrl",
    users,
    () => "temobay/admin/avatars"
  );

  console.log("Summary:", summary);
  console.log("Unique URLs handled:", moved.size);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
