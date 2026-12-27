// প্রোডাক্টের নাম থেকে ক্যাটাগরি সাজেশন — বাংলা ও ইংরেজি, আংশিক মিলসহ।
// এটি শুধু সাজেশন দেয়; অনুমতি ছাড়া কোনো ক্যাটাগরি নির্বাচন করে না।

import { buildCategoryTree, categoryPath } from "@/lib/category-tree";
import type { CategoryRecord } from "@/lib/category-service";

export type CategorySuggestion = {
  id: string;
  name: string;
  path: string;
  pathIds: string[];
  score: number;
};

const STOP_WORDS = new Set([
  "the", "and", "for", "with", "new", "original", "best", "quality", "premium",
  "এর", "ও", "এবং", "জন্য", "নতুন", "ভালো", "সেরা", "আসল",
]);

function normalize(text: string) {
  return text
    .toLowerCase()
    .replace(/[.,/\\|()[\]{}:;!?"'`~@#$%^&*_+=<>-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokens(text: string) {
  return normalize(text)
    .split(" ")
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
}

/** ছোট স্ট্রিংয়ের আংশিক মিল: যেকোনো পাশ থেকে ৩+ অক্ষরের সাধারণ অংশ */
function commonPrefixScore(a: string, b: string) {
  const min = Math.min(a.length, b.length);
  for (let len = min; len >= 3; len--) {
    if (a.includes(b.slice(0, len)) || b.includes(a.slice(0, len))) return len;
  }
  return 0;
}

function scoreLeaf(title: string, leaf: CategoryRecord) {
  const titleNorm = normalize(title);
  const leafName = normalize(leaf.name);
  if (!titleNorm || !leafName) return 0;

  let score = 0;
  // পুরো নাম মিলে গেলে সবচেয়ে বেশি
  if (titleNorm.includes(leafName)) score += 60;
  if (leafName.includes(titleNorm) && titleNorm.length >= 3) score += 40;

  const titleTokens = tokens(title);
  const leafTokens = tokens(leaf.name);
  for (const tt of titleTokens) {
    for (const lt of leafTokens) {
      if (tt === lt) score += 18;
      else if (tt.length >= 3 && lt.length >= 3) {
        if (lt.includes(tt) || tt.includes(lt)) score += 12;
        else {
          const part = commonPrefixScore(tt, lt);
          if (part >= 3) score += Math.min(part, 6) * 2;
        }
      }
    }
  }
  return score;
}

// প্যারেন্ট/পথের নামের সাথে মিল — শুধু লিফের নামে মিল থাকলেই বোনাস হিসেবে যোগ হয়
function pathBonus(title: string, pathText: string, pathWords: string[]) {
  const titleNorm = normalize(title);
  const titleTokens = tokens(title);
  let score = 0;
  for (const tt of titleTokens) {
    for (const pw of pathWords) {
      if (tt === pw) score += 6;
      else if (tt.length >= 3 && pw.length >= 3 && (pw.includes(tt) || tt.includes(pw))) score += 4;
    }
  }
  if (pathText.includes(titleNorm)) score += 10;
  return score;
}

export function suggestCategories(
  title: string,
  categories: CategoryRecord[],
  limit = 6
): CategorySuggestion[] {
  const cleanTitle = (title ?? "").trim();
  if (cleanTitle.length < 2) return [];
  const tree = buildCategoryTree(categories);
  const results: CategorySuggestion[] = [];

  for (const category of categories) {
    // শুধু লিফ ক্যাটাগরি — প্যারেন্টে প্রোডাক্ট দেওয়া যায় না
    if ((tree.childrenOf.get(category.id) ?? []).length > 0) continue;
    const path = categoryPath(tree, category.id) as CategoryRecord[];
    const pathText = normalize(path.map((p) => p.name).join(" "));
    const pathWords = tokens(path.map((p) => p.name).join(" "));
    const leafScore = scoreLeaf(cleanTitle, category);
    if (leafScore <= 0) continue;
    const score = leafScore + pathBonus(cleanTitle, pathText, pathWords);
    if (score > 0) {
      results.push({
        id: category.id,
        name: category.name,
        path: path.map((p) => p.name).join(" › "),
        pathIds: path.map((p) => p.id),
        score,
      });
    }
  }

  return results
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name, "bn"))
    .slice(0, limit);
}
