import { NextResponse } from "next/server";
import { z } from "zod";
import { getSearchSuggestions } from "@/lib/search/autocomplete";
import { checkRateLimit, clientIp, rateLimitResponse } from "@/lib/rate-limit";

const querySchema = z.object({
  q: z.string().trim().max(60).catch(""),
  limit: z.coerce.number().int().min(1).max(8).catch(5),
});

export async function GET(request: Request) {
  const rl = await checkRateLimit(`search:${clientIp(request)}`, 60, 60_000);
  if (!rl.ok) return rateLimitResponse(rl.resetAt);
  const { searchParams } = new URL(request.url);
  const parsed = querySchema.safeParse({
    q: searchParams.get("q") ?? "",
    limit: searchParams.get("limit") ?? 5,
  });
  const q = parsed.success ? parsed.data.q : "";
  const limit = parsed.success ? parsed.data.limit : 5;

  const suggestions = await getSearchSuggestions(q, limit);

  return NextResponse.json(suggestions, {
    headers: {
      // একই prefix বারবার টাইপ হলে DB পর্যন্ত না গিয়ে ক্যাশ থেকেই আসবে
      "Cache-Control": "public, max-age=20, s-maxage=60, stale-while-revalidate=120",
    },
  });
}
