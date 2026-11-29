import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const nextConfig: NextConfig = {
  experimental: {
    // CSS ফাইল দুটি (এজে প্রায় ৩০ KB) হেডে render-blocking <link> হিসেবে যেত —
    // মোবাইলে PageSpeed-এ ৫৮০ms ব্লক দেখাচ্ছিল। CSS সরাসরি HTML-এ inline করলে
    // আলাদা রিকোয়েস্টই লাগে না (HTML এজ-ক্যাশে থাকায় খরচ বাড়ে না)।
    inlineCss: true,
  },
  // Next-এর ফাইল ট্রেসিং pg-cloudflare-এর শুধু Node এন্ট্রি (dist/empty.js) কপি করে।
  // Cloudflare Workers বিল্ডে pg-র দরকার dist/index.js + esm — তাই পুরো প্যাকেজ রাখি।
  outputFileTracingIncludes: {
    "/*": ["./node_modules/pg-cloudflare/**"],
  },
};

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

export default withNextIntl(nextConfig);
