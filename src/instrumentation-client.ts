import * as Sentry from "@sentry/nextjs";

// ক্লায়েন্ট বান্ডলে DSN বিল্ড-টাইমে ইনলাইন হয়, তাই NEXT_PUBLIC_ প্রিফিক্স
const isDev = process.env.NODE_ENV !== "production";

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  environment: isDev ? "development" : "production",
  tracesSampleRate: isDev ? 1.0 : 0.1,
  integrations: [Sentry.replayIntegration()],
  // ১০% সেশনে রিপ্লে, এরর হলে ১০০%
  replaysSessionSampleRate: 0.1,
  replaysOnErrorSampleRate: 1.0,
});

// ক্লায়েন্ট-সাইড নেভিগেশন ট্রেস করে
export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
