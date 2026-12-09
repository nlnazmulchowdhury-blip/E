const fs = require("fs");
const path = require("path");
const { tokenize } = require("./tokenize");

const MODEL_FILE = path.join(__dirname, "..", "model", "model.json");

let model = null;

function load() {
  if (model) return model;
  if (!fs.existsSync(MODEL_FILE)) {
    throw new Error("Model not trained. Run: npm run train");
  }
  model = JSON.parse(fs.readFileSync(MODEL_FILE, "utf8"));
  return model;
}

function reload() {
  model = null;
  return load();
}

function cosine(a, aNorm, b, bNorm) {
  if (!aNorm || !bNorm) return 0;
  let dot = 0;
  for (const t in a) {
    if (b[t]) dot += a[t] * b[t];
  }
  return dot / (aNorm * bNorm);
}

function vectorizeQuery(q, m) {
  const tokens = tokenize(q);
  const tf = {};
  for (const t of tokens) tf[t] = (tf[t] || 0) + 1;
  const maxTf = Math.max(1, ...Object.values(tf).concat([1]));
  const vec = {};
  let norm = 0;
  for (const t in tf) {
    const idf = m.idf[t] || 0;
    const w = (tf[t] / maxTf) * idf;
    vec[t] = w;
    norm += w * w;
  }
  return { vec, norm: Math.sqrt(norm), tokens };
}

function applySettings(text, settings) {
  const s = settings || {};
  return text
    .replace(/\{siteName\}/g, s.siteName || "TemoBay")
    .replace(/\{supportPhone\}/g, s.supportPhone || "09612-000000")
    .replace(/\{supportEmail\}/g, s.supportEmail || "support@temobay.com")
    .replace(/\{orderPhone\}/g, s.orderPhone || "09612-000000");
}

function chat(messages, settings) {
  const m = load();
  const s = Object.assign({}, m.settings, settings || {});
  const products = Array.isArray(s.products) ? s.products : (Array.isArray((settings || {}).products) ? (settings || {}).products : []);

  // last user message
  const lastUser = [...messages].reverse().find((x) => x.role === "user");
  const query = lastUser ? lastUser.content : "";
  if (!query.trim()) {
    return { reply: applySettings(m.intentProtos.greeting ? m.intentProtos.greeting.answer : "হ্যালো!", s) };
  }

  const { vec, norm } = vectorizeQuery(query, m);

  // intent detection via prototypes
  let bestIntent = null;
  let bestIntentScore = 0;
  for (const name in m.intentProtos) {
    const p = m.intentProtos[name];
    const sc = cosine(vec, norm, p.vector, p.norm);
    if (sc > bestIntentScore) {
      bestIntentScore = sc;
      bestIntent = name;
    }
  }

  // document retrieval (prefer question variants over answer docs)
  let bestDoc = null;
  let bestScore = 0;
  const candidates = [];
  for (const d of m.docs) {
    const sc = cosine(vec, norm, d.vector, d.norm);
    // boost question-variant docs slightly
    const boost = d.isAnswerDoc ? 0.9 : 1.0;
    const final = sc * boost;
    candidates.push({ d, score: final });
    if (final > bestScore) {
      bestScore = final;
      bestDoc = d;
    }
  }
  candidates.sort((a, b) => b.score - a.score);

  // threshold
  const THRESHOLD = 0.18;
  const isGreeting = bestIntent === "greeting" && bestIntentScore > 0.25;
  const isThanks = bestIntent === "thanks" && bestIntentScore > 0.25;

  let reply;
  if (isThanks) {
    reply = m.intentProtos.thanks.answer;
  } else if (isGreeting && bestScore < 0.3) {
    reply = m.intentProtos.greeting.answer;
  } else if (bestDoc && bestScore >= THRESHOLD) {
    reply = bestDoc.answer;
    // if top candidate is an answer-doc, prefer its paired question doc answer (same id)
    if (bestDoc.isAnswerDoc) {
      const qdoc = candidates.find((c) => !c.d.isAnswerDoc && c.d.id === bestDoc.id);
      if (qdoc) reply = qdoc.d.answer;
    }
  } else {
    // fallback
    reply = m.intentProtos.fallback ? m.intentProtos.fallback.answer : m.docs.find((d) => d.id === "unknown_fallback").answer;
  }

  // follow-up suggestions for low confidence
  if (bestScore < 0.35 && bestScore >= THRESHOLD) {
    reply += "\n\nআরও সাহায্য লাগলে জানাবেন।";
  }

  // inject product suggestions text only when template has a placeholder
  if (products && products.length && reply.includes("{products}")) {
    const list = products
      .map((p, i) => {
        const price = p.price != null ? ` — ৳${Number(p.price).toLocaleString("en-IN")}` : "";
        return `${i + 1}. [${p.title}](/products/${p.slug})${price}`;
      })
      .join("\n");
    reply = reply.replace("{products}", list);
  } else if (reply.includes("{products}")) {
    reply = reply.replace("{products}", "[সার্চ](/search) বা [ক্যাটাগরি](/categories) ব্রাউজ করুন।");
  }

  return { reply: applySettings(reply, s), intent: bestIntent, score: bestScore };
}

module.exports = { load, reload, chat, applySettings };