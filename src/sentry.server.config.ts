import * as Sentry from "@sentry/nextjs";

// লোকাল `next dev`-এ প্রতিটি ট্রেস দেখা যায় (1.0), প্রোডাকশনে ১০% (0.1)
const isDev = process.env.NODE_ENV !== "production";

Sentry.init({
  dsn: process.env.SENTRY_DSN,
  environment: isDev ? "development" : "production",
  tracesSampleRate: isDev ? 1.0 : 0.1,
});
