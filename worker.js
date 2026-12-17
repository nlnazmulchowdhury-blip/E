/**
 * Worker entrypoint — OpenNext-এর তৈরি .open-next/worker.js-কে মুড়ে দেয়।
 *
 * প্রতিটি পেজ রিকোয়েস্টে পুরো Next.js রেন্ডার (Prisma কুয়েরি সহ) চালালে
 * Worker-এর CPU বাজেট (প্ল্যান অনুযায়ী খুব ছোট) প্রায়ই শেষ হয়ে
 * "Worker exceeded CPU time limit" (503) আসে। তাই লগইন না করা দর্শনার্থীদের
 * পাবলিক পেজ Cloudflare-এর এজ ক্যাশে রাখি — দ্বিতীয় ভিজিট থেকে রেন্ডারই হয় না।
 *
 * কুকি/অথরাইজেশন আছে এমন রিকোয়েস্ট (লগইন করা ইউজার, কার্ট, অর্ডার) কখনো
 * ক্যাশ হয় না, তাই ব্যক্তিগত ডেটা একজনের কাছ থেকে আরেকজনের কাছে যাওয়ার সুযোগ নেই।
 *
 * Sentry-র `withSentry` পুরো entry-কে মুড়ে দেয়, তাই Worker-এ ঘটে যাওয়া এরর আর
 * রিকোয়েস্ট-ট্রেস (Next.js রুটের নাম সহ http.server স্প্যান) সরাসরি Sentry-তে যায়।
 * DSN/এনভায়রনমেন্ট wrangler.jsonc-এর vars থেকে আসে।
 */
import * as Sentry from "@sentry/nextjs/cloudflare";
import openNext from "./.open-next/worker.js";

const PUBLIC_PATH = /^\/(?:$|@|categories(?:\/|$)|products\/|shops\/|search|become-seller|become-admin)/;
const EDGE_MAX_AGE = 120;

function isPublicGet(request, url) {
  if (request.method !== "GET") return false;
  if (request.headers.has("cookie") || request.headers.has("authorization")) return false;
  return PUBLIC_PATH.test(url.pathname);
}

const worker = {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (!isPublicGet(request, url)) {
      return openNext.fetch(request, env, ctx);
    }

    // `caches.default` শুধু Workers রানটাইমে থাকে
    const cache = globalThis.caches.default;
    const cacheKey = new Request(`${url.origin}${url.pathname}${url.search}`, { method: "GET" });

    const hit = await cache.match(cacheKey);
    if (hit) {
      const headers = new Headers(hit.headers);
      headers.set("x-edge-cache", "HIT");
      return new Response(hit.body, { status: hit.status, headers });
    }

    const response = await openNext.fetch(request, env, ctx);
    const contentType = response.headers.get("content-type") ?? "";

    if (
      response.status === 200 &&
      contentType.includes("text/html") &&
      !response.headers.has("set-cookie")
    ) {
      const headers = new Headers(response.headers);
      headers.set(
        "cache-control",
        `public, max-age=0, s-maxage=${EDGE_MAX_AGE}, stale-while-revalidate=600`
      );
      headers.set("x-edge-cache", "MISS");
      const out = new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers,
      });
      ctx.waitUntil(cache.put(cacheKey, out.clone()));
      return out;
    }

    return response;
  },
};

export default Sentry.withSentry(
  (env) => ({
    dsn: env.SENTRY_DSN,
    environment: env.SENTRY_ENVIRONMENT ?? "production",
    // লোকাল wrangler dev-এ সব ট্রেস, প্রোডাকশনে ১০%
    tracesSampleRate: env.SENTRY_ENVIRONMENT === "development" ? 1.0 : 0.1,
  }),
  worker
);
