// Cloudinary-তে ছবি আপলোড — কী শুধু সার্ভারে থাকে, ব্রাউজারে যায় না

export type CloudinaryConfig = {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
};

export function getCloudinaryConfig(): CloudinaryConfig | null {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();
  if (!cloudName || !apiKey || !apiSecret) return null;
  return { cloudName, apiKey, apiSecret };
}

export function isCloudinaryConfigured() {
  return getCloudinaryConfig() !== null;
}

async function sha1Hex(value: string) {
  const bytes = new TextEncoder().encode(value);
  const hash = await crypto.subtle.digest("SHA-1", bytes);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function uploadToCloudinary(
  file: File | Blob,
  options?: { folder?: string; resourceType?: "image" | "video" }
) {
  const config = getCloudinaryConfig();
  if (!config) {
    throw new Error("Cloudinary কনফিগার করা হয়নি");
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const folder = options?.folder?.trim() || "temobay";
  const params = { folder, timestamp };
  const toSign = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key as keyof typeof params]}`)
    .join("&");
  const signature = await sha1Hex(`${toSign}${config.apiSecret}`);

  const body = new FormData();
  body.append("file", file);
  body.append("api_key", config.apiKey);
  body.append("timestamp", String(timestamp));
  body.append("folder", folder);
  body.append("signature", signature);

  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(config.cloudName)}/${options?.resourceType ?? "image"}/upload`,
    {
      method: "POST",
      body,
      signal: AbortSignal.timeout(30_000),
    }
  );

  const data = (await res.json().catch(() => null)) as {
    secure_url?: string;
    public_id?: string;
    error?: { message?: string };
  } | null;

  if (!res.ok || !data?.secure_url) {
    console.error(
      "[cloudinary] আপলোড ব্যর্থ:",
      res.status,
      data?.error?.message
    );
    throw new Error(data?.error?.message || `Cloudinary ${res.status}`);
  }

  return {
    url: data.secure_url,
    publicId: data.public_id ?? "",
  };
}

// Cloudinary URL থেকে public_id বের করে (যেমন .../image/upload/v123/temobay/a/b.png → temobay/a/b)
// অন্য ডোমেইন বা অন্য ক্লাউডের URL হলে null দেয়
export function cloudinaryPublicIdFromUrl(url: string): string | null {
  const config = getCloudinaryConfig();
  if (!config) return null;
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (parsed.hostname !== "res.cloudinary.com") return null;
  const parts = parsed.pathname.split("/").filter(Boolean);
  if (
    parts.length < 4 ||
    parts[0] !== config.cloudName ||
    parts[1] !== "image" ||
    parts[2] !== "upload"
  ) {
    return null;
  }
  const rest = parts.slice(3);
  const file = decodeURIComponent(rest.pop() ?? "");
  if (!file) return null;
  // ট্রান্সফরমেশন (w_300,c_fill ইত্যাদি) ও ভার্সন (v123) অংশ বাদ দিই
  const folders = rest.filter(
    (seg) => !/^v\d+$/.test(seg) && !seg.includes("_")
  );
  const name = file.replace(/\.[a-zA-Z0-9]+$/, "");
  if (!name) return null;
  return [...folders, name].join("/");
}

// Cloudinary থেকে একটি ছবি স্থায়ীভাবে মুছে দেয়
export async function deleteFromCloudinary(publicId: string) {
  const config = getCloudinaryConfig();
  if (!config) {
    throw new Error("Cloudinary কনফিগার করা হয়নি");
  }
  const timestamp = Math.floor(Date.now() / 1000);
  const params = {
    invalidate: "true",
    public_id: publicId,
    timestamp: String(timestamp),
  };
  const toSign = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key as keyof typeof params]}`)
    .join("&");
  const signature = await sha1Hex(`${toSign}${config.apiSecret}`);

  const body = new URLSearchParams({
    public_id: publicId,
    api_key: config.apiKey,
    timestamp: String(timestamp),
    invalidate: "true",
    signature,
  });

  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(config.cloudName)}/image/destroy`,
    {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body,
      signal: AbortSignal.timeout(15_000),
    }
  );

  const data = (await res.json().catch(() => null)) as {
    result?: string;
    error?: { message?: string };
  } | null;

  // "not found" মানে আগেই মোছা — সেটিকে সফল ধরাই
  if (!res.ok || (data?.result !== "ok" && data?.result !== "not found")) {
    throw new Error(
      data?.error?.message || `Cloudinary ${res.status}`
    );
  }
  return true;
}

// একগুচ্ছ URL-এর Cloudinary ছবি মোছার চেষ্টা করে — ব্যর্থ হলেও কাজ থামে না
// (আমাদের Cloudinary-র নয় এমন URL বাদ পড়ে)
export async function deleteCloudinaryImagesByUrl(
  urls: (string | null | undefined)[]
) {
  const publicIds = new Set<string>();
  for (const url of urls) {
    if (!url) continue;
    const publicId = cloudinaryPublicIdFromUrl(url);
    if (publicId) publicIds.add(publicId);
  }
  for (const publicId of publicIds) {
    try {
      await deleteFromCloudinary(publicId);
    } catch (e) {
      console.error("[cloudinary] ডিলিট ব্যর্থ:", publicId, e);
    }
  }
}
