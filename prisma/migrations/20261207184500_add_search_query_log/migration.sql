-- Smart autocomplete: জনপ্রিয় সার্চের জন্য কুয়েরি লগ (শুধু additive)
CREATE TABLE IF NOT EXISTS "SearchQueryLog" (
    "id" TEXT NOT NULL,
    "query" TEXT NOT NULL,
    "resultCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SearchQueryLog_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "SearchQueryLog_createdAt_idx" ON "SearchQueryLog"("createdAt");
CREATE INDEX IF NOT EXISTS "SearchQueryLog_query_idx" ON "SearchQueryLog"("query");
