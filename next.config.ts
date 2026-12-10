import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { withSentryConfig } from "@sentry/nextjs/config";

const nextConfig: NextConfig = {
  // Chrome-এ 127.0.0.1 ব্যবহার করলে Next.js ডেভ পেজ লোড ব্লক করে।
  allowedDevOrigins: ["127.0.0.1"],
  experimental: {
    // CSS ফাইল দুটি (এজে প্রায় ৩০ KB) হেডে render-blocking <link> হিসেবে যেত —
    // মোবাইলে PageSpeed-এ ৫৮০ms ব্লক দেখাচ্ছিল। CSS সরাসরি HTML-এ inline করলে
    // আলাদা রিকোয়েস্টই লাগে না (HTML এজ-ক্যাশে থাকায় খরচ বাড়ে না)।
    inlineCss: true,
    agentUpgrade: false,
  },
  // Next-এর ফাইল ট্রেসিং pg-cloudflare-এর শুধু Node এন্ট্রি (dist/empty.js) কপি করে।
  // Cloudflare Workers বিল্ডে pg-র দরকার dist/index.js + esm — তাই পুরো প্যাকেজ রাখি।
  outputFileTracingIncludes: {
    "/*": ["./node_modules/pg-cloudflare/**"],
  },
};

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

// withSentryConfig বিল্ডে source map আপলোড করে (SENTRY_AUTH_TOKEN), যাতে
// প্রোডাকশন স্ট্যাক ট্রেস মিনিফায়েড না দেখায়।
export default withSentryConfig(withNextIntl(nextConfig), {
  org: "nazmul-ht",
  project: "javascript-nextjs",
  // লোকাল বিল্ডে চুপচাপ, CI-তে লগ দেখায়
  silent: !process.env.CI,
  widenClientFileUpload: true,
  authToken: process.env.SENTRY_AUTH_TOKEN,
});
