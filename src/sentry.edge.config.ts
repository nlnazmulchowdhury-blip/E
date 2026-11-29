import * as Sentry from "@sentry/nextjs";

// middleware এজ রানটাইমে চলে — সার্ভারের মতো একই স্যাম্পলিং
const isDev = process.env.NODE_ENV !== "production";

Sentry.init({
  dsn: process.env.SENTRY_DSN,
  environment: isDev ? "development" : "production",
  tracesSampleRate: isDev ? 1.0 : 0.1,
});
