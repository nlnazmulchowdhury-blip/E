// Workers-এ SMTP সকেট চলে না, তাই HTTP API দিয়ে মেইল পাঠাই।
// প্রোভাইডার বাছাই: RESEND_API_KEY থাকলে Resend (আমাদের নিজের কোড পাঠায়),
// নাহলে Supabase Auth (নিজের কোড পাঠায় ও যাচাই করে)। কোনোটাই না থাকলে
// মেইল পাঠানো হয় না — তখন কোডটি স্ক্রিনে দেখানো হয়।
import { isSupabaseAuthConfigured, sendSupabaseOtpEmail } from "@/lib/supabase-auth";

export type OtpProvider = "resend" | "supabase";

export type MailResult =
  | { ok: true; via: OtpProvider }
  | {
      ok: false;
      reason: "not-configured" | "provider-error";
      code?: string;
      status?: number;
      detail?: string;
    };

const RESEND_ENDPOINT = "https://api.resend.com/emails";

/** OTP ইমেইল কোন প্রোভাইডার দিয়ে যাবে — `null` মানে কিছুই কনফিগার করা নেই। */
export function otpEmailProvider(): OtpProvider | null {
  if (process.env.RESEND_API_KEY) return "resend";
  if (isSupabaseAuthConfigured()) return "supabase";
  return null;
}

export function isEmailConfigured(): boolean {
  return otpEmailProvider() !== null;
}

/** Supabase নিজের কোড তৈরি করে, তাই আমাদের কোড এখানে অব্যবহৃত। */
function otpHtml(name: string, code: string): string {
  const safeName = name.replace(/[<>&"]/g, "");
  return `<!doctype html>
<html lang="bn"><body style="margin:0;background:#f6f7f9;padding:24px;font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
    <tr><td align="center">
      <table role="presentation" width="100%" style="max-width:520px;background:#ffffff;border-radius:16px;padding:32px">
        <tr><td style="font-size:18px;font-weight:700;color:#1a2b4a">TemoBay</td></tr>
        <tr><td style="padding-top:16px;font-size:15px;color:#374151">
          হ্যালো ${safeName},<br/>TemoBay-তে অ্যাকাউন্ট খুলতে নিচের কোডটি ব্যবহার করুন।
        </td></tr>
        <tr><td align="center" style="padding:24px 0">
          <div style="display:inline-block;background:#fdf6e3;border:1px solid #fcb800;border-radius:12px;padding:14px 28px;font-size:30px;letter-spacing:10px;font-weight:700;color:#1a2b4a">${code}</div>
        </td></tr>
        <tr><td style="font-size:13px;color:#6b7280">
          কোডটির মেয়াদ ১০ মিনিট। আপনি অনুরোধ না করে থাকলে এই ইমেইলটি উপেক্ষা করুন।
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;
}

async function sendViaResend({
  to,
  name,
  code,
}: {
  to: string;
  name: string;
  code: string;
}): Promise<MailResult> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return { ok: false, reason: "not-configured" };

  const from = process.env.MAIL_FROM || "TemoBay <onboarding@resend.dev>";

  try {
    const response = await fetch(RESEND_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [to],
        subject: `TemoBay ভেরিফিকেশন কোড: ${code}`,
        text: `হ্যালো ${name},\n\nTemoBay অ্যাকাউন্ট ভেরিফাই করার কোড: ${code}\n\nকোডটির মেয়াদ ১০ মিনিট।`,
        html: otpHtml(name, code),
      }),
    });

    if (!response.ok) {
      const detail = (await response.text()).slice(0, 300);
      return { ok: false, reason: "provider-error", status: response.status, detail: `HTTP ${response.status}: ${detail}` };
    }
    return { ok: true, via: "resend" };
  } catch (error) {
    return {
      ok: false,
      reason: "provider-error",
      detail: error instanceof Error ? error.message : undefined,
    };
  }
}

export async function sendRegistrationOtpEmail({
  to,
  name,
  code,
}: {
  to: string;
  name: string;
  code: string;
}): Promise<MailResult> {
  const provider = otpEmailProvider();
  if (!provider) return { ok: false, reason: "not-configured" };

  if (provider === "supabase") {
    const result = await sendSupabaseOtpEmail(to);
    if (result.ok) return { ok: true, via: "supabase" };
    if (result.reason === "not-configured") return { ok: false, reason: "not-configured" };
    return {
      ok: false,
      reason: "provider-error",
      code: result.code,
      status: result.status,
      detail: result.detail,
    };
  }

  return sendViaResend({ to, name, code });
}
