import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { checkRateLimit, clientIp, rateLimitResponse } from "@/lib/rate-limit";
import { prisma } from "@/lib/prisma";
import {
  cloudinaryPublicIdFromUrl,
  deleteFromCloudinary,
  isCloudinaryConfigured,
  uploadToCloudinary,
} from "@/lib/cloudinary";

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

// MIME খালি বা অচেনা এলে ফাইলের এক্সটেনশন দেখে ধরার চেষ্টা করি (যেমন .webp)
function resolveImageType(file: File) {
  const type = file.type.toLowerCase();
  if (ALLOWED_TYPES.has(type)) return type;
  const ext = file.name.toLowerCase().split(".").pop() ?? "";
  return EXTENSION_TYPES[ext] ?? type;
}
const UPLOAD_FAILED = "ছবি আপলোড ব্যর্থ হয়েছে, আবার চেষ্টা করুন";
const PURPOSES = new Set(["products", "shops", "banners", "payments"]);

// ফোল্ডারের নামে নিরাপদ অক্ষর রাখি — স্লাগ/আইডিতে অন্য কিছু থাকলে বদলে যায়
function safeSegment(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "unknown";
}

// শুধু অ্যাডমিন, সেলার ও সেলারের স্টাফ; সব ছবি Cloudinary-তে যায়
// সেলারের ছবি temobay/sellers/<username>/<purpose> ফোল্ডারে (ইউজারনেম না থাকলে শপ স্লাগ),
// অ্যাডমিনের ছবি temobay/admin/<purpose>-এ
export async function POST(req: Request) {
  const rl = await checkRateLimit(`upload:${clientIp(req)}`, 30, 60_000);
  if (!rl.ok) return rateLimitResponse(rl.resetAt);
  const session = await auth();
  const user = session?.user;
  const role = user?.role;
  const userId = user?.id;
  const staffSellerId = user?.staffSellerId;

  const profile = staffSellerId
    ? await prisma.sellerProfile.findUnique({
        where: { id: staffSellerId },
        select: {
          id: true,
          status: true,
          shop: { select: { slug: true, username: true } },
        },
      })
    : userId
      ? await prisma.sellerProfile.findUnique({
          where: { userId },
          select: {
            id: true,
            status: true,
            shop: { select: { slug: true, username: true } },
          },
        })
      : null;

  let allowed = role === "ADMIN" || role === "STAFF" || role === "SELLER";
  if (!allowed && userId) {
    allowed = profile?.status === "APPROVED";
  }
  if (!allowed) {
    return NextResponse.json({ error: "অনুমতি নেই" }, { status: 403 });
  }

  if (!isCloudinaryConfigured()) {
    return NextResponse.json(
      { error: "Cloudinary কনফিগার করা হয়নি" },
      { status: 503 }
    );
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json({ error: "রিকোয়েস্ট পড়া যায়নি" }, { status: 400 });
  }
  const file = formData.get("file");
  const kind = formData.get("kind") === "video" ? "video" : "image";
  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: kind === "video" ? "ভিডিওর ফাইল দরকার" : "ছবির ফাইল দরকার" },
      { status: 400 }
    );
  }
  if (file.size === 0) {
    return NextResponse.json(
      { error: kind === "video" ? "ভিডিওর ফাইল খালি" : "ছবির ফাইল খালি" },
      { status: 400 }
    );
  }
  if (kind === "video") {
    const type = file.type.toLowerCase();
    if (type !== "video/mp4") {
      return NextResponse.json(
        { error: "শুধু MP4 ভিডিও আপলোড করা যাবে" },
        { status: 400 }
      );
    }
    if (file.size > 100 * 1024 * 1024) {
      return NextResponse.json(
        { error: "ভিডিও সর্বোচ্চ 100MB হতে পারবে" },
        { status: 400 }
      );
    }
  } else {
    if (!ALLOWED_TYPES.has(resolveImageType(file))) {
      return NextResponse.json(
        { error: "শুধু JPG/PNG/WebP/GIF ছবি আপলোড করা যাবে" },
        { status: 400 }
      );
    }
    if (file.size > MAX_SIZE) {
      return NextResponse.json(
        { error: "ছবি সর্বোচ্চ ৫MB হতে পারবে" },
        { status: 400 }
      );
    }
  }

  const rawPurpose = formData.get("purpose");
  const purpose =
    typeof rawPurpose === "string" && PURPOSES.has(rawPurpose)
      ? rawPurpose
      : "misc";

  // সেলার/সেলারের স্টাফ/অনুমোদিত সেলার → নিজের ইউজারনেমের ফোল্ডার; অ্যাডমিন → admin ফোল্ডার
  // অ্যাডমিন নিজের শপের কভার আপলোড করলে সেটিও শপের ইউজারনেম ফোল্ডারেই যায়
  const isAdminUpload =
    (role === "ADMIN" || (role === "STAFF" && !staffSellerId)) &&
    !(purpose === "shops" && profile?.shop);
  const owner =
    profile?.shop?.username || profile?.shop?.slug || profile?.id || userId || "unknown";
  const baseFolder = isAdminUpload
    ? "temobay/admin"
    : `temobay/sellers/${safeSegment(owner)}`;
  const folder =
    kind === "video" ? `${baseFolder}/${purpose}/videos` : `${baseFolder}/${purpose}`;

  try {
    const { url } = await uploadToCloudinary(file, {
      folder,
      resourceType: kind === "video" ? "video" : "image",
    });
    return NextResponse.json({ url });
  } catch (e) {
    console.error("[upload] Cloudinary ব্যর্থ:", e);
    return NextResponse.json({ error: UPLOAD_FAILED }, { status: 502 });
  }
}

// Cloudinary থেকে ছবি ডিলিট — শুধু নিজের অনুমোদিত ফোল্ডারের ছবি মোছা যায়
// (অ্যাডমিন: temobay/admin/..., সেলার/স্টাফ: নিজের temobay/sellers/<owner>/...)
export async function DELETE(req: Request) {
  const rl = await checkRateLimit(`upload-delete:${clientIp(req)}`, 30, 60_000);
  if (!rl.ok) return rateLimitResponse(rl.resetAt);
  const session = await auth();
  const user = session?.user;
  const role = user?.role;
  const userId = user?.id;
  const staffSellerId = user?.staffSellerId;

  const profile = staffSellerId
    ? await prisma.sellerProfile.findUnique({
        where: { id: staffSellerId },
        select: {
          id: true,
          status: true,
          shop: { select: { slug: true, username: true } },
        },
      })
    : userId
      ? await prisma.sellerProfile.findUnique({
          where: { userId },
          select: {
            id: true,
            status: true,
            shop: { select: { slug: true, username: true } },
          },
        })
      : null;

  let allowed = role === "ADMIN" || role === "STAFF" || role === "SELLER";
  if (!allowed && userId) {
    allowed = profile?.status === "APPROVED";
  }
  if (!allowed) {
    return NextResponse.json({ error: "অনুমতি নেই" }, { status: 403 });
  }

  if (!isCloudinaryConfigured()) {
    return NextResponse.json(
      { error: "Cloudinary কনফিগার করা হয়নি" },
      { status: 503 }
    );
  }

  let body: { url?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "রিকোয়েস্ট পড়া যায়নি" }, { status: 400 });
  }
  const url = typeof body.url === "string" ? body.url.trim() : "";
  const publicId = url ? cloudinaryPublicIdFromUrl(url) : null;
  if (!publicId) {
    return NextResponse.json(
      { error: "এই ছবিটি Cloudinary-র নয়" },
      { status: 400 }
    );
  }

  const isAdmin = role === "ADMIN" || (role === "STAFF" && !staffSellerId);
  if (isAdmin) {
    if (!publicId.startsWith("temobay/")) {
      return NextResponse.json({ error: "অনুমতি নেই" }, { status: 403 });
    }
  } else {
    const owner =
      profile?.shop?.username || profile?.shop?.slug || profile?.id || userId || "unknown";
    const prefix = `temobay/sellers/${safeSegment(owner)}/`;
    if (!publicId.startsWith(prefix)) {
      return NextResponse.json({ error: "অনুমতি নেই" }, { status: 403 });
    }
  }

  try {
    await deleteFromCloudinary(publicId);
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("[upload] Cloudinary ডিলিট ব্যর্থ:", e);
    return NextResponse.json(
      { error: "ছবি ডিলিট ব্যর্থ হয়েছে, আবার চেষ্টা করুন" },
      { status: 502 }
    );
  }
}
