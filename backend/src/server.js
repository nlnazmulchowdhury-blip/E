const http = require("http");
const { load, chat } = require("./model");

const PORT = process.env.AI_PORT || 4000;
const HOST = process.env.AI_HOST || "127.0.0.1";

// preload model — মডেল না থাকলে সার্ভার চালু করাই অর্থহীন, তাই স্পষ্টভাবে থামি
  try {
    load();
    console.log("Model loaded.");
  } catch (e) {
  console.error("Model load failed:", e.message);
  console.error("Run: npm run train  (backend ফোল্ডারে)");
  process.exit(1);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

function send(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  });
  res.end(body);
}

const server = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    });
    return res.end();
  }

  const url = (req.url || "/").split("?")[0];

  if (url === "/health" && req.method === "GET") {
    return send(res, 200, { ok: true, service: "temobay-ai-backend" });
  }

  if (url === "/chat" && req.method === "POST") {
    let body;
    try {
      body = JSON.parse(await readBody(req) || "{}");
    } catch {
      return send(res, 400, { error: "invalid json" });
    }
    const messages = Array.isArray(body.messages) ? body.messages : [];
    const cleaned = messages
      .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim())
      .slice(-20)
      .map((m) => ({ role: m.role, content: String(m.content).slice(0, 2000) }));

    if (!cleaned.length || cleaned[cleaned.length - 1].role !== "user") {
      return send(res, 400, { error: "no user message" });
    }

    const settings = body.settings || {};
    if (Array.isArray(body.products)) settings.products = body.products;
    try {
      const result = chat(cleaned, settings);
      return send(res, 200, { reply: result.reply, intent: result.intent, score: result.score });
    } catch (err) {
      console.error("chat error", err);
      return send(res, 500, { reply: "নেটওয়ার্ক সমস্যা। আবার চেষ্টা করুন।" });
    }
  }

  return send(res, 404, { error: "not found" });
});

server.listen(PORT, HOST, () => {
  console.log(`AI backend listening on http://${HOST}:${PORT}`);
});