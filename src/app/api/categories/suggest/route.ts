import { NextResponse } from "next/server";
import { getActiveCategories } from "@/lib/category-service";
import { suggestCategories } from "@/lib/category-suggest";

export const dynamic = "force-dynamic";

// GET /api/categories/suggest?title=<প্রোডাক্টের নাম> — heuristic সাজেশন (বাংলা+ইংরেজি, আংশিক মিল)
export async function GET(request: Request) {
  const url = new URL(request.url);
  const title = (url.searchParams.get("title") ?? url.searchParams.get("q") ?? "").trim();
  if (title.length < 2) return NextResponse.json({ suggestions: [] });
  const active = await getActiveCategories();
  const suggestions = suggestCategories(title, active).map(({ score: _score, ...rest }) => rest);
  return NextResponse.json({ suggestions });
}
