// পিসি থেকে ছবি আপলোড করে তার URL ফেরত দেয় — একাধিক জায়গায় দরকার হয়
export type UploadPurpose = "products" | "shops" | "banners" | "payments";

const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);
const MAX_SIZE = 5 * 1024 * 1024;
const EXTENSION_TYPES: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
};

// কিছু ব্রাউজারে .webp ফাইলের MIME খালি/অন্য কিছু আসে — এক্সটেনশন দেখেও ধরার চেষ্টা করি
export function resolveImageType(file: File) {
  const type = file.type.toLowerCase();
  if (ALLOWED_TYPES.has(type)) return type;
  const ext = file.name.toLowerCase().split(".").pop() ?? "";
  return EXTENSION_TYPES[ext] ?? type;
}

function validateImageFile(file: File): string | null {
  if (!ALLOWED_TYPES.has(resolveImageType(file))) {
    return "শুধু JPG/PNG/WebP/GIF ছবি আপলোড করা যাবে";
  }
  if (file.size > MAX_SIZE) {
    return "ছবি সর্বোচ্চ ৫MB হতে পারবে";
  }
  if (file.size === 0) {
    return "ছবির ফাইল খালি";
  }
  return null;
}

export function uploadImageFile(
  file: File,
  onProgress?: (percent: number) => void,
  purpose?: UploadPurpose
): Promise<string> {
  const invalid = validateImageFile(file);
  if (invalid) return Promise.reject(new Error(invalid));

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const fd = new FormData();
    fd.append("file", file);
    if (purpose) fd.append("purpose", purpose);
    xhr.open("POST", "/api/upload");
    xhr.timeout = 60_000;
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) {
        onProgress(Math.round((e.loaded / e.total) * 100));
      }
    };
    xhr.onload = () => {
      try {
        const data = JSON.parse(xhr.responseText) as { url?: string; error?: string };
        if (xhr.status >= 200 && xhr.status < 300 && data.url) {
          resolve(data.url);
        } else {
          reject(new Error(data.error ?? "আপলোড ব্যর্থ হয়েছে"));
        }
      } catch {
        reject(new Error("আপলোড ব্যর্থ হয়েছে"));
      }
    };
    xhr.onerror = () => reject(new Error("আপলোড ব্যর্থ হয়েছে"));
    xhr.ontimeout = () => reject(new Error("আপলোড সময় পার হয়েছে, আবার চেষ্টা করুন"));
    xhr.send(fd);
  });
}

// এমপি৪ ভিডিও আপলোড — সর্বোচ্চ 100MB, ছবির মতোই /api/upload-এ যায়
export function uploadVideoFile(
  file: File,
  onProgress?: (percent: number) => void,
  purpose: UploadPurpose = "products"
): Promise<string> {
  if (file.type.toLowerCase() !== "video/mp4") {
    return Promise.reject(new Error("শুধু MP4 ভিডিও আপলোড করা যাবে"));
  }
  if (file.size === 0) return Promise.reject(new Error("ভিডিওর ফাইল খালি"));
  if (file.size > 100 * 1024 * 1024) {
    return Promise.reject(new Error("ভিডিও সর্বোচ্চ 100MB হতে পারবে"));
  }

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const fd = new FormData();
    fd.append("file", file);
    fd.append("purpose", purpose);
    fd.append("kind", "video");
    xhr.open("POST", "/api/upload");
    xhr.timeout = 300_000;
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) {
        onProgress(Math.round((e.loaded / e.total) * 100));
      }
    };
    xhr.onload = () => {
      try {
        const data = JSON.parse(xhr.responseText) as { url?: string; error?: string };
        if (xhr.status >= 200 && xhr.status < 300 && data.url) {
          resolve(data.url);
        } else {
          reject(new Error(data.error ?? "ভিডিও আপলোড ব্যর্থ হয়েছে"));
        }
      } catch {
        reject(new Error("ভিডিও আপলোড ব্যর্থ হয়েছে"));
      }
    };
    xhr.onerror = () => reject(new Error("ভিডিও আপলোড ব্যর্থ হয়েছে"));
    xhr.ontimeout = () => reject(new Error("ভিডিও আপলোড সময় পার হয়েছে, আবার চেষ্টা করুন"));
    xhr.send(fd);
  });
}

// Cloudinary থেকে ছবি মোছে (ব্রাউজার থেকে সরাসরি ডিলিট করার জন্য)
export async function deleteImageByUrl(url: string): Promise<boolean> {
  if (!url || !url.includes("res.cloudinary.com")) return false;
  try {
    const res = await fetch("/api/upload", {
      method: "DELETE",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ url }),
    });
    return res.ok;
  } catch {
    return false;
  }
}
