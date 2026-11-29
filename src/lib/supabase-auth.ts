// Supabase Auth দিয়ে ইমেইল OTP পাঠানো ও যাচাই।
// Workers-এ SMTP সকেট চলে না, কিন্তু Supabase-এর HTTP API শুধু fetch দিয়ে কাজ করে —
// তাই পাবলিশেবল (anon) কী দিয়েই সার্ভার থেকে OTP পাঠানো যায়, কোনো সার্ভিস-রোল কী লাগে না।
//
// মনে রাখতে হবে: Supabase ড্যাশবোর্ডে Authentication → Emails → Magic Link টেমপ্লেটে
// {{ .Token }} রাখতে হবে, নাহলে মেইলে ৬ সংখ্যার কোডটাই আসবে না।

export type SupabaseOtpResult =
  | { ok: true }
  | {
      ok: false;
      reason: "not-configured" | "provider-error";
      status?: number;
      code?: string;
      detail?: string;
    };

function config(): { url: string; key: string } | null {
  const url = (process.env.SUPABASE_URL ?? "").trim().replace(/\/+$/, "");
  const key = (process.env.SUPABASE_PUBLISHABLE_KEY ?? process.env.SUPABASE_ANON_KEY ?? "").trim();
  return url && key ? { url, key } : null;
}

export function isSupabaseAuthConfigured(): boolean {
  return config() !== null;
}

function headers(key: string): Record<string, string> {
  return {
    apikey: key,
    Authorization: `Bearer ${key}`,
    "Content-Type": "application/json",
  };
}

async function readFailure(response: Response): Promise<SupabaseOtpResult> {
  let code: string | undefined;
  let detail: string | undefined;
  try {
    const text = await response.text();
    detail = text.slice(0, 300);
    try {
      const parsed = JSON.parse(text) as { error_code?: string; msg?: string; message?: string };
      code = parsed.error_code;
      detail = parsed.msg ?? parsed.message ?? detail;
    } catch {
      // JSON নয় — কাঁচা বডিটাই যথেষ্ট
    }
  } catch {
    // বডি পড়া যায়নি
  }
  return { ok: false, reason: "provider-error", status: response.status, code, detail };
}

/** SUCCESS: Supabase নিজের তৈরি ৬ সংখ্যার কোড ইমেইলে পাঠায় (আমাদের কোড নয়)। */
export async function sendSupabaseOtpEmail(to: string): Promise<SupabaseOtpResult> {
  const cfg = config();
  if (!cfg) return { ok: false, reason: "not-configured" };

  try {
    const response = await fetch(`${cfg.url}/auth/v1/otp`, {
      method: "POST",
      headers: headers(cfg.key),
      body: JSON.stringify({ email: to, create_user: true }),
    });
    if (!response.ok) return await readFailure(response);
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      reason: "provider-error",
      detail: error instanceof Error ? error.message : undefined,
    };
  }
}

/** ইউজারের দেওয়া কোড Supabase-এ যাচাই করা (ভুল হলে Supabase-ই 403 দেয়)। */
export async function verifySupabaseOtpEmail(
  email: string,
  token: string
): Promise<SupabaseOtpResult> {
  const cfg = config();
  if (!cfg) return { ok: false, reason: "not-configured" };

  try {
    const response = await fetch(`${cfg.url}/auth/v1/verify`, {
      method: "POST",
      headers: headers(cfg.key),
      body: JSON.stringify({ type: "email", email, token }),
    });
    if (!response.ok) return await readFailure(response);
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      reason: "provider-error",
      detail: error instanceof Error ? error.message : undefined,
    };
  }
}
