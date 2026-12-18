import { NextResponse } from "next/server";
import { checkRateLimit, clientIp, rateLimitResponse } from "@/lib/rate-limit";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getSiteSettings, SITE_SETTING_KEYS } from "@/lib/site-settings";

const PRODUCT_INTENT_RE =
  /প্রোডাক্ট\s*(দেখাও|দেখান|সাজেস্ট|রিকমেন্ড|সুপারিশ)|show\s*(me\s*)?([0-9০-৯]+\s*)?(a\s*)?products?|suggest\s*products?|recommend\s*products?|best\s*products?|top\s*products?|featured\s*products?|কি\s*কিনব|কিনতে\s*চাই/i;

const BN_DIGIT_MAP: Record<string, string> = {
  "০": "0", "১": "1", "২": "2", "৩": "3", "৪": "4",
  "৫": "5", "৬": "6", "৭": "7", "৮": "8", "৯": "9",
};

const NUMBER_WORDS: Record<string, number> = {
  "একটা": 1, "একটি": 1, "এক": 1,
  "দুইটা": 2, "দুইটি": 2, "দুটা": 2, "দুটি": 2, "দুই": 2,
  "তিনটা": 3, "তিনটি": 3, "তিন": 3,
  "চারটা": 4, "চারটি": 4, "চার": 4,
  "পাঁচটা": 5, "পাঁচটি": 5, "পাঁচ": 5,
  "ছয়টা": 6, "ছয়": 6,
  "সাতটা": 7, "সাত": 7,
  "আটটা": 8, "আট": 8,
  "নয়টা": 9, "নয়": 9,
  "দশটা": 10, "দশ": 10,
  "one": 1, "two": 2, "three": 3, "four": 4, "five": 5,
  "six": 6, "seven": 7, "eight": 8, "nine": 9, "ten": 10,
  "a": 1,
};

function extractProductCount(text: string): number {
  const digitMatch = text.match(/[০-৯0-9]+/);
  if (digitMatch) {
    const num = parseInt(
      digitMatch[0].replace(/[০-৯]/g, (d) => BN_DIGIT_MAP[d] ?? d),
      10
    );
    if (!isNaN(num) && num > 0) return Math.min(num, 20);
  }
  const lower = text.toLowerCase();
  const keys = Object.keys(NUMBER_WORDS).sort((a, b) => b.length - a.length);
  for (const k of keys) {
    if (lower.includes(k.toLowerCase())) {
      return Math.min(NUMBER_WORDS[k], 20);
    }
  }
  return 5;
}

type ChatMessage = { role: "user" | "assistant"; content: string };

const MAX_MESSAGES = 20;
const MAX_INPUT_CHARS = 2000;

export async function POST(req: Request) {
  const rl = await checkRateLimit(`support:${clientIp(req)}`, 20, 60_000);
  if (!rl.ok) return rateLimitResponse(rl.resetAt);
  let body: { messages?: ChatMessage[] };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid json" }, { status: 400 });
  }

  const messages = Array.isArray(body?.messages) ? body.messages : [];
  const cleaned: ChatMessage[] = messages
    .filter(
      (m) =>
        m &&
        (m.role === "user" || m.role === "assistant") &&
        typeof m.content === "string" &&
        m.content.trim().length > 0
    )
    .slice(-MAX_MESSAGES)
    .map((m) => ({
      role: m.role,
      content: m.content.slice(0, MAX_INPUT_CHARS),
    }));

  if (cleaned.length === 0 || cleaned[cleaned.length - 1].role !== "user") {
    return NextResponse.json({ error: "no user message" }, { status: 400 });
  }

  const session = await auth().catch(() => null);
  const userName = session?.user?.name || session?.user?.email || "";

  let settings: Record<string, unknown> = {};
  try {
    settings = await getSiteSettings([
      SITE_SETTING_KEYS.siteName,
      SITE_SETTING_KEYS.siteTagline,
      SITE_SETTING_KEYS.supportPhone,
      SITE_SETTING_KEYS.supportEmail,
      SITE_SETTING_KEYS.orderPhone,
    ]);
  } catch {
    settings = {};
  }

  const siteName = (settings[SITE_SETTING_KEYS.siteName] as string) || "TemoBay";
  const supportPhone = (settings[SITE_SETTING_KEYS.supportPhone] as string) || "09612-000000";
  const supportEmail = (settings[SITE_SETTING_KEYS.supportEmail] as string) || "support@temobay.com";
  const orderPhone = (settings[SITE_SETTING_KEYS.orderPhone] as string) || supportPhone;

  // detect product-suggestion intent and fetch a few top products
  const lastUserMsg = cleaned[cleaned.length - 1]?.content || "";
  const requestedCount = extractProductCount(lastUserMsg);
  type SuggestedProduct = {
    id: string;
    title: string;
    slug: string;
    price: number;
    imageUrl: string | null;
  };
  let products: SuggestedProduct[] = [];

  async function loadProducts(count: number): Promise<SuggestedProduct[]> {
    try {
      const rows = await prisma.product.findMany({
        where: { status: "APPROVED", deletedAt: null },
        include: { images: { orderBy: { position: "asc" }, take: 1 } },
        orderBy: [{ ratingAvg: "desc" }, { createdAt: "desc" }],
        take: count,
      });
      return rows.map((p) => ({
        id: p.id,
        title: p.title,
        slug: p.slug,
        price: Number(p.price),
        imageUrl: p.images?.[0]?.url ?? null,
      }));
    } catch {
      return [];
    }
  }

  if (PRODUCT_INTENT_RE.test(lastUserMsg)) {
    products = await loadProducts(requestedCount);
  }

  const backendUrl =
    process.env.AI_BACKEND_URL || "http://127.0.0.1:4000";

  const askBackend = async (items: SuggestedProduct[]) => {
    const res = await fetch(`${backendUrl.replace(/\/$/, "")}/chat`, {
      method: "POST",
      // ব্যাকএন্ড ঝুলে গেলে চ্যাট আটকে থাকবে না
      signal: AbortSignal.timeout(8000),
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        messages: cleaned,
        settings: {
          siteName,
          supportPhone,
          supportEmail,
          orderPhone,
        },
        products: items,
      }),
    });
    if (!res.ok) {
      throw new Error(`backend ${res.status}`);
    }
    return res.json();
  };

  try {
    let data = await askBackend(products);

    // ওপরের রেগেক্স ধরে না নিলেও ব্যাকএন্ড বলতে পারে প্রশ্নটা প্রোডাক্ট নিয়ে।
    // তখন তালিকা এনে আবার জিজ্ঞাসা করি, যাতে উত্তরে প্রোডাক্টের নাম বসে।
    if (
      products.length === 0 &&
      (data?.intent === "product_suggest" || data?.intent === "product_search")
    ) {
      const extra = await loadProducts(requestedCount);
      if (extra.length > 0) {
        products = extra;
        data = await askBackend(products);
      }
    }

    const reply =
      (typeof data?.reply === "string" && data.reply.trim()) ||
      "দুঃখিত, উত্তর পাওয়া যায়নি। আবার চেষ্টা করুন।";

    // append logged-in user context note is handled by backend via settings; keep userName unused but harmless
    void userName;

    return NextResponse.json({ reply, products });
  } catch (err) {
    console.error("support chat backend error", err);
    return NextResponse.json(
      {
        reply:
          "দুঃখিত, এই মুহূর্তে AI সহায়তা সক্রিয় নেই। সরাসরি যোগাযোগ করুন: " +
          supportEmail +
          " অথবা " +
          supportPhone,
      },
      { status: 200 }
    );
  }
}