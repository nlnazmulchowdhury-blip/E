// সেলার RichTextEditor/উন্নত এডিটর থেকে আসা HTML পরিষ্কার করে — শুধু নিরাপদ ট্যাগ ও অ্যাট্রিবিউট রাখে
// (স্ক্রিপ্ট/ইভেন্ট হ্যান্ডলার/javascript লিংক বাদ যায়)। সার্ভার ও ক্লায়েন্ট দুটোতেই চলে।

const ALLOWED_TAGS = new Set([
  "b", "strong", "i", "em", "u", "s", "strike", "br", "div", "p", "span",
  "ul", "ol", "li", "a", "img",
  "h1", "h2", "h3", "h4", "h5", "h6", "blockquote", "hr", "sub", "sup", "code", "pre",
  "table", "thead", "tbody", "tfoot", "tr", "td", "th",
]);

// শুধু এই স্টাইলগুলোই রাখা হয়, আর মানগুলো কঠোর নিয়মে মেলাতে হয়
const STYLE_RULES: Record<string, RegExp> = {
  "text-align": /^(left|center|right|justify)$/i,
  color: /^(#[0-9a-f]{3,8}|rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(\s*,\s*(0|1|0?\.\d+))?\s*\)|[a-z]{3,20})$/i,
  "background-color": /^(#[0-9a-f]{3,8}|rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(\s*,\s*(0|1|0?\.\d+))?\s*\)|[a-z]{3,20})$/i,
  "font-size": /^(\d+(\.\d+)?(px|em|rem|%)|xx-small|x-small|small|medium|large|x-large|xx-large|xxx-large)$/i,
  "font-weight": /^(normal|bold|bolder|lighter|[1-9]00)$/i,
  "font-style": /^(normal|italic|oblique)$/i,
  "text-decoration": /^(none|underline|line-through)$/i,
  "text-decoration-line": /^(none|underline|line-through)$/i,
  padding: /^\d{1,3}(px|em|%)?(\s+\d{1,3}(px|em|%)?){0,3}$/i,
  "border-radius": /^\d{1,3}px$/i,
  border: /^\d{1,2}px\s+(solid|dashed|dotted)\s+(#[0-9a-f]{3,8}|[a-z]{3,20})$/i,
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function safeUrl(value: string, allowMail: boolean): string | null {
  let url = value.trim();
  if (/^(https?:\/\/|\/(?!\/))/i.test(url)) return url;
  if (allowMail && /^(mailto:|tel:)/i.test(url)) return url;
  // প্রোটোকল ছাড়া লেখা ঠিকানা (যেমন example.com/a.jpg) — https যোগ করি
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)+(:\d+)?(\/[^\s]*)?$/i.test(url)) {
    url = `https://${url}`;
    return url;
  }
  return null;
}

function parseAttrs(raw: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const re = /([a-zA-Z-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(raw))) {
    attrs[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4] ?? "";
  }
  return attrs;
}

function cleanStyle(raw: string): string {
  const out: string[] = [];
  for (const decl of raw.split(";")) {
    const idx = decl.indexOf(":");
    if (idx < 0) continue;
    const prop = decl.slice(0, idx).trim().toLowerCase();
    const val = decl.slice(idx + 1).trim();
    const rule = STYLE_RULES[prop];
    if (rule && rule.test(val)) out.push(`${prop}: ${val}`);
  }
  return out.join("; ");
}

function cleanOpenTag(tag: string, rawAttrs: string): string {
  const attrs = parseAttrs(rawAttrs);
  const parts: string[] = [];
  if (tag === "a") {
    const href = attrs.href ? safeUrl(attrs.href, true) : null;
    if (href) {
      parts.push(`href="${escapeHtml(href)}"`);
      if (/^https?:\/\//i.test(href)) parts.push('target="_blank"', 'rel="noopener noreferrer nofollow"');
    }
  } else if (tag === "img") {
    const src = attrs.src ? safeUrl(attrs.src, false) : null;
    if (!src) return "";
    parts.push(`src="${escapeHtml(src)}"`, `alt="${escapeHtml((attrs.alt ?? "").slice(0, 200))}"`);
  } else if (tag === "td" || tag === "th") {
    if (/^\d{1,2}$/.test(attrs.colspan ?? "") && Number(attrs.colspan) >= 1 && Number(attrs.colspan) <= 20) {
      parts.push(`colspan="${attrs.colspan}"`);
    }
    if (/^\d{1,2}$/.test(attrs.rowspan ?? "") && Number(attrs.rowspan) >= 1 && Number(attrs.rowspan) <= 50) {
      parts.push(`rowspan="${attrs.rowspan}"`);
    }
  }
  if (attrs.style) {
    const style = cleanStyle(attrs.style);
    if (style) parts.push(`style="${escapeHtml(style)}"`);
  }
  return `<${tag}${parts.length ? " " + parts.join(" ") : ""}>`;
}

export function sanitizeRichHtml(html: string): string {
  if (!html) return "";
  // কোনো ট্যাগই নেই — সাধারণ লেখা, নতুন লাইন whitespace-pre-line দিয়ে দেখানো হবে
  if (!/<[a-zA-Z/]/.test(html)) return html;
  const tokens = html.split(/(<!--[\s\S]*?-->|<[^>]*>)/g);
  let out = "";
  for (const token of tokens) {
    if (!token) continue;
    if (token.startsWith("<!--")) continue;
    if (token.startsWith("<")) {
      const m = /^<\s*(\/?)\s*([a-zA-Z][a-zA-Z0-9]*)([^>]*)>$/.exec(token);
      if (!m) continue;
      const closing = m[1] === "/";
      const tag = m[2].toLowerCase();
      if (!ALLOWED_TAGS.has(tag)) {
        out += escapeHtml(token);
        continue;
      }
      if (tag === "img" || tag === "br" || tag === "hr") {
        out += closing ? "" : cleanOpenTag(tag, m[3]);
        continue;
      }
      out += closing ? `</${tag}>` : cleanOpenTag(tag, m[3]);
    } else {
      out += token;
    }
  }
  return out;
}
