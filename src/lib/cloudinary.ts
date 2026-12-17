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
  options?: { folder?: string }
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
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(config.cloudName)}/image/upload`,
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
