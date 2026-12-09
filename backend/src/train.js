const fs = require("fs");
const path = require("path");
const { tokenize } = require("./tokenize");

const DATA_DIR = path.join(__dirname, "..", "data");
const MODEL_DIR = path.join(__dirname, "..", "model");
const MODEL_FILE = path.join(MODEL_DIR, "model.json");

function loadJson(file) {
  return JSON.parse(fs.readFileSync(path.join(DATA_DIR, file), "utf8"));
}

function main() {
  const faq = loadJson("faq.json");

  // Build corpus: each FAQ entry expands into one document per question variant
  const docs = [];
  for (const entry of faq) {
    const variants = entry.questions && entry.questions.length ? entry.questions : [entry.id];
    for (const q of variants) {
      docs.push({
        id: entry.id,
        intent: entry.intent,
        question: q,
        answer: entry.answer,
        tokens: tokenize(q),
      });
    }
    // also index the answer text (helps retrieval when query matches answer keywords)
    docs.push({
      id: entry.id,
      intent: entry.intent,
      question: entry.id,
      answer: entry.answer,
      tokens: tokenize(entry.answer),
      isAnswerDoc: true,
    });
  }

  // IDF
  const N = docs.length;
  const df = {};
  for (const d of docs) {
    const seen = new Set(d.tokens);
    for (const t of seen) df[t] = (df[t] || 0) + 1;
  }
  const idf = {};
  for (const t in df) {
    idf[t] = Math.log((N + 1) / (df[t] + 1)) + 1;
  }

  // TF-IDF vectors
  for (const d of docs) {
    const tf = {};
    for (const t of d.tokens) tf[t] = (tf[t] || 0) + 1;
    const maxTf = Math.max(1, ...Object.values(tf));
    const vec = {};
    let norm = 0;
    for (const t in tf) {
      const w = (tf[t] / maxTf) * (idf[t] || 0);
      vec[t] = w;
      norm += w * w;
    }
    d.vector = vec;
    d.norm = Math.sqrt(norm);
  }

  // Intent prototypes (centroid of question-variant vectors per intent)
  const intents = {};
  for (const d of docs) {
    if (d.isAnswerDoc) continue;
    if (!intents[d.intent]) intents[d.intent] = { sum: {}, count: 0, sampleAnswer: d.answer };
    const c = intents[d.intent];
    for (const t in d.vector) c.sum[t] = (c.sum[t] || 0) + d.vector[t];
    c.count++;
    c.sampleAnswer = d.answer;
  }
  const intentProtos = {};
  for (const name in intents) {
    const c = intents[name];
    const vec = {};
    let norm = 0;
    for (const t in c.sum) {
      const w = c.sum[t] / c.count;
      vec[t] = w;
      norm += w * w;
    }
    intentProtos[name] = { vector: vec, norm: Math.sqrt(norm), answer: c.sampleAnswer };
  }

  const model = {
    version: 1,
    trainedAt: new Date().toISOString(),
    numDocs: docs.length,
    numIntents: Object.keys(intentProtos).length,
    idf,
    docs: docs.map((d) => ({
      id: d.id,
      intent: d.intent,
      question: d.question,
      answer: d.answer,
      vector: d.vector,
      norm: d.norm,
      isAnswerDoc: !!d.isAnswerDoc,
    })),
    intentProtos,
    settings: {
      siteName: "TemoBay",
      supportPhone: "09612-000000",
      supportEmail: "support@temobay.com",
      orderPhone: "09612-000000",
    },
  };

  if (!fs.existsSync(MODEL_DIR)) fs.mkdirSync(MODEL_DIR, { recursive: true });
  fs.writeFileSync(MODEL_FILE, JSON.stringify(model));
  console.log(`Trained model: ${docs.length} docs, ${Object.keys(intentProtos).length} intents -> ${MODEL_FILE}`);
}

main();