"use client";

import * as Sentry from "@sentry/nextjs";
import NextError from "next/error";
import { useEffect } from "react";

export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html>
      <body>
        {/* App Router স্ট্যাটাস কোড দেয় না, তাই 0 পাঠিয়ে জেনেরিক এরর দেখাই */}
        <NextError statusCode={0} />
      </body>
    </html>
  );
}
