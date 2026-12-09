// Tokenizer for Bangla + English mixed text
const STOP = new Set([
  "the","a","an","is","are","was","were","be","been","being","to","of","in","on","at","for","with","and","or","but","if","then","so","as","by","from","this","that","these","those","i","you","he","she","it","we","they","me","my","your","his","her","its","our","their","am","do","does","did","have","has","had","will","would","can","could","should","may","might","must","not","no","yes","please",  "ok","okay",
  "এ","এই","এটা","এটি","ও","ওই","কি","কিন্তু","এবং","অথবা","বা","যদি","তাহলে","কারণ","তাই","এর","এরা","তার","তাদের","আমি","আমার","তুমি","তোমার","আপনি","আপনার","সে","তার","এটি","এটা","আমরা","আমাদের","তারা","তাদের","হয়","হয়েছে","হবে","করা","করে","করব","করবে","করেছে","করছে","একটি","একটা","এক","এ","সেই","সেটা","সেটি","এই","ওই","এইটা","ওইটা","কি","কী","কে","কাকে","কার","কোথায়","কবে","কিভাবে","কেন","না","নয়","হ্যাঁ","জি","আচ্ছা","সাহায্য","সাহায্যে","করুন","করুন","লাগে","লাগবে","দিন","দেন","দেব","দেবে","দাও","দিতে","নিতে","নিন","দেখুন","জানান","জানতে","চাই","চাই","পারি","পারে","পারেন","পারব","পারবে","হতে","হতে","পারে","আছে","আছি","আছেন","নেই","থাকে","থাকবে","থাকে","হয়","হয়ে","আমাকে","তোমাকে","আপনাকে","তাকে",
]);

function tokenize(text) {
  if (!text) return [];
  const lower = String(text).toLowerCase();
  // split on non-word (keep Bangla unicode letters/digits)
  const tokens = lower.split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean);
  const out = [];
  for (const t of tokens) {
    if (t.length < 2) continue;
    if (STOP.has(t)) continue;
    out.push(t);
  }
  return out;
}

module.exports = { tokenize, STOP };