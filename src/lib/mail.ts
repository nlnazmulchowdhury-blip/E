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

/** OTP ইমেইলের ডিজাইন — Supabase টেমপ্লেট (email-templates/otp.html) এর সাথে একই রকম। */
function otpHtml(name: string, code: string, purpose: "registration" | "payment" = "registration"): string {
  const heading =
    purpose === "payment"
      ? "পেমেন্ট নম্বর যাচাইয়ের কোড"
      : "ইমেইল ভেরিফিকেশন কোড";
  const body =
    purpose === "payment"
      ? "আপনার পেমেন্ট নম্বর যাচাই করতে নিচের ৪ সংখ্যার কোডটি ব্যবহার করুন।"
      : "TemoBay অ্যাকাউন্ট খোলা সম্পূর্ণ করতে নিচের ৬ সংখ্যার কোডটি ব্যবহার করুন।";
  const safeName = name.replace(/[<>&"]/g, "");
  return `<!doctype html>
<html lang="bn">
<head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>TemoBay ভেরিফিকেশন কোড</title></head>
<body style="margin:0;padding:0;background-color:#f4f5f7">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0">আপনার TemoBay ভেরিফিকেশন কোড: ${code} — ১০ মিনিটের মধ্যে ব্যবহার করুন।</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f4f5f7;padding:32px 12px">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px;background-color:#ffffff;border:1px solid #e8eaee;border-radius:16px;overflow:hidden;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif">
        <tr><td style="height:5px;background-color:#fcb800;line-height:5px;font-size:0">&nbsp;</td></tr>
        <tr><td style="padding:28px 32px 0 32px">
          <div style="font-size:20px;font-weight:700;color:#1a2b4a;letter-spacing:-0.2px">TemoBay</div>
          <div style="padding-top:2px;font-size:12px;color:#8a93a3">ই-কমার্স ও মার্কেটপ্লেস</div>
        </td></tr>
        <tr><td style="padding:24px 32px 0 32px">
          <h1 style="margin:0;font-size:18px;line-height:26px;color:#1a2b4a;font-weight:700">${heading}</h1>
          <p style="margin:8px 0 0 0;font-size:14px;line-height:22px;color:#4b5563">
            হ্যালো ${safeName},<br/>${body}
          </p>
        </td></tr>
        <tr><td align="center" style="padding:24px 32px 8px 32px">
          <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="background-color:#fffaf0;border:1px dashed #fcb800;border-radius:12px">
            <tr><td style="padding:16px 22px 16px 32px;font-family:'Courier New',Courier,monospace;font-size:32px;line-height:38px;letter-spacing:10px;font-weight:700;color:#1a2b4a">${code}</td></tr>
          </table>
        </td></tr>
        <tr><td align="center" style="padding:0 32px 24px 32px">
          <p style="margin:0;font-size:13px;line-height:20px;color:#6b7280">কোডটির মেয়াদ <strong style="color:#1a2b4a">১০ মিনিট</strong>।</p>
        </td></tr>
        <tr><td style="padding:0 32px"><div style="height:1px;background-color:#eef0f3;line-height:1px;font-size:0">&nbsp;</div></td></tr>
        <tr><td style="padding:20px 32px 28px 32px">
          <p style="margin:0;font-size:12px;line-height:19px;color:#8a93a3">
            আপনি অনুরোধ না করে থাকলে এই ইমেইলটি উপেক্ষা করুন — আপনার অ্যাকাউন্টে কোনো পরিবর্তন হবে না। কোডটি কারও সাথে শেয়ার করবেন না।
          </p>
        </td></tr>
      </table>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif">
        <tr><td align="center" style="padding:18px 12px 4px 12px;font-size:12px;line-height:19px;color:#9aa3b2">TemoBay • ঢাকা, বাংলাদেশ<br/>সহায়তা: 09612-000000 • support@temobay.com</td></tr>
        <tr><td align="center" style="padding:6px 12px 0 12px;font-size:11px;line-height:18px;color:#b6bdc9">এই ইমেইলটি স্বয়ংক্রিয়ভাবে পাঠানো হয়েছে — উত্তর দেওয়ার প্রয়োজন নেই।</td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;
}

async function sendViaResend({
  to,
  name,
  code,
  purpose = "registration",
}: {
  to: string;
  name: string;
  code: string;
  purpose?: "registration" | "payment";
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
        html: otpHtml(name, code, purpose),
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

export async function sendPaymentOtpEmail({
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

  return sendViaResend({ to, name, code, purpose: "payment" });
}
