import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  // Prisma seed ও AI backend Node-এর CommonJS — require অনুমোদিত
  {
    files: ["prisma/**/*.js", "backend/**/*.js"],
    rules: { "@typescript-eslint/no-require-imports": "off" },
  },
  globalIgnores([
    ".next/**",
    ".open-next/**",
    ".wrangler/**",
    ".tmp/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // এই ফোল্ডারগুলো এই অ্যাপের কোড নয় — লিন্ট করার দরকার নেই
    "freebuff-sites-build/**",
    "freefall/**",
    "standalone-ai-saas/**",
    "worker.js",
  ]),
]);
