// সেলারের পেমেন্ট নম্বর যাচাইয়ের OTP SMS।
// Workers-এ SMTP/সকেট চলে না, তাই শুধু HTTP API দিয়ে SMS পাঠানো হয়।
//
// প্রোভাইডার বাছাই (উপরেরটি আগে):
// 1. SMSNETBD_API_KEY থাকলে sms.net.bd / Alpha SMS (বাংলাদেশ, ফ্রি ট্রায়াল ক্রেডিট)
// 2. BULKSMSBD_API_KEY + BULKSMSBD_SENDER_ID থাকলে BulkSMSBD (বাংলাদেশ)
// 3. SENT_API_KEY থাকলে Sent v3 API (https://docs.sent.dm)
// 4. SMS_API_URL + SMS_API_KEY থাকলে কাস্টম গেটওয়ে (POST JSON {to, message})
// কোনোটাই না থাকলে SMS পাঠানো হয় না — তখন কোডটি স্ক্রিনে দেখানো হয়।

export type SmsProvider = "smsnetbd" | "bulksmsbd" | "sent" | "custom";

export type SmsResult =
  | { ok: true; via: SmsProvider }
  | {
      ok: false;
      reason: "not-configured" | "provider-error";
      status?: number;
      detail?: string;
    };

const SENT_ENDPOINT = "https://api.sent.dm/v3/messages";
const SMSNETBD_ENDPOINT = "https://api.sms.net.bd/sendsms";
const BULKSMSBD_ENDPOINT = "https://bulksmsbd.net/api/smsapi";

function smsProvider(): SmsProvider | null {
  if (process.env.SMSNETBD_API_KEY) return "smsnetbd";
  if (process.env.BULKSMSBD_API_KEY && process.env.BULKSMSBD_SENDER_ID) return "bulksmsbd";
  if (process.env.SENT_API_KEY) return "sent";
  if (process.env.SMS_API_URL && process.env.SMS_API_KEY) return "custom";
  return null;
}

export function isSmsConfigured(): boolean {
  return smsProvider() !== null;
}

/** 01XXXXXXXXX → +8801XXXXXXXXX (Sent E.164 ফরম্যাট চায়) */
export function toE164(number: string): string {
  const digits = number.replace(/\D/g, "");
  if (digits.startsWith("880")) return `+${digits}`;
  if (digits.startsWith("0")) return `+88${digits}`;
  return `+${digits}`;
}

/** 01XXXXXXXXX → 8801XXXXXXXXX (বাংলাদেশি গেটওয়ে কান্ট্রি কোড চায়) */
export function toBdNumber(number: string): string {
  const digits = number.replace(/\D/g, "");
  if (digits.startsWith("880")) return digits;
  if (digits.startsWith("0")) return `88${digits}`;
  return digits;
}

function otpText(code: string): string {
  return `TemoBay ভেরিফিকেশন কোড: ${code}। মেয়াদ ১০ মিনিট। কোডটি কারও সাথে শেয়ার করবেন না।`;
}

async function readError(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { error?: { code?: string; message?: string } };
    const code = body?.error?.code;
    const message = body?.error?.message;
    return [code, message].filter(Boolean).join(": ") || `HTTP ${response.status}`;
  } catch {
    return `HTTP ${response.status}`;
  }
}

async function post(
  url: string,
  headers: Record<string, string>,
  body: unknown,
  via: SmsProvider
): Promise<SmsResult> {
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      return {
        ok: false,
        reason: "provider-error",
        status: response.status,
        detail: await readError(response),
      };
    }
    return { ok: true, via };
  } catch (error) {
    return {
      ok: false,
      reason: "provider-error",
      detail: error instanceof Error ? error.message : undefined,
    };
  }
}

// বাংলাদেশি গেটওয়ে: form-urlencoded POST, উত্তর JSON-এ সাফল্য/ব্যর্থতা
async function postForm(
  url: string,
  fields: Record<string, string>
): Promise<{ status: number; json: Record<string, unknown> } | { failed: SmsResult }> {
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams(fields).toString(),
    });
    let json: Record<string, unknown> = {};
    try {
      json = (await response.json()) as Record<string, unknown>;
    } catch {
      json = {};
    }
    return { status: response.status, json };
  } catch (error) {
    return {
      failed: {
        ok: false,
        reason: "provider-error",
        detail: error instanceof Error ? error.message : undefined,
      },
    };
  }
}

export async function sendOtpSms({ to, code }: { to: string; code: string }): Promise<SmsResult> {
  const provider = smsProvider();
  if (!provider) return { ok: false, reason: "not-configured" };

  const message = otpText(code);

  if (provider === "smsnetbd") {
    const fields: Record<string, string> = {
      api_key: process.env.SMSNETBD_API_KEY as string,
      msg: message,
      to: toBdNumber(to),
    };
    if (process.env.SMSNETBD_SENDER_ID) fields.sender_id = process.env.SMSNETBD_SENDER_ID;

    const result = await postForm(SMSNETBD_ENDPOINT, fields);
    if ("failed" in result) return result.failed;

    // sms.net.bd: {"error": 0, "msg": "Request successfully submitted"} = ঠিক আছে
    const errorCode = result.json.error;
    if (errorCode !== 0 && errorCode !== "0") {
      return {
        ok: false,
        reason: "provider-error",
        status: result.status,
        detail: `${String(errorCode ?? "?")}: ${String(result.json.msg ?? "")}`.trim(),
      };
    }
    return { ok: true, via: "smsnetbd" };
  }

  if (provider === "bulksmsbd") {
    const result = await postForm(
      BULKSMSBD_ENDPOINT,
      {
        api_key: process.env.BULKSMSBD_API_KEY as string,
        type: "text",
        number: toBdNumber(to),
        senderid: process.env.BULKSMSBD_SENDER_ID as string,
        message,
      }
    );
    if ("failed" in result) return result.failed;

    // BulkSMSBD: response_code 202 = সফল, বাকি সব ব্যর্থ (যেমন 1007 = ব্যালান্স নেই)
    const code2 = result.json.response_code;
    if (code2 !== 202 && code2 !== "202") {
      return {
        ok: false,
        reason: "provider-error",
        status: result.status,
        detail: `${String(code2 ?? "?")}: ${String(result.json.success_message ?? result.json.error_message ?? "")}`.trim(),
      };
    }
    return { ok: true, via: "bulksmsbd" };
  }

  if (provider === "sent") {
    const headers: Record<string, string> = { "x-api-key": process.env.SENT_API_KEY as string };
    // শুধু অর্গানাইজেশন কী হলে প্রোফাইল আইডি দরকার হয়
    if (process.env.SENT_PROFILE_ID) headers["x-profile-id"] = process.env.SENT_PROFILE_ID;
    return post(
      SENT_ENDPOINT,
      headers,
      { to: [toE164(to)], channel: ["sms"], text: message },
      "sent"
    );
  }

  const senderId = process.env.SMS_SENDER_ID;
  return post(
    process.env.SMS_API_URL as string,
    { Authorization: `Bearer ${process.env.SMS_API_KEY}` },
    {
      to,
      message,
      ...(senderId ? { sender_id: senderId } : {}),
    },
    "custom"
  );
}

export async function sendOtpWhatsApp({ to, code }: { to: string; code: string }): Promise<SmsResult> {
  // WhatsApp শুধু Sent (channel whatsapp) দিয়ে যায় — BD গেটওয়েগুলো SMS-এর জন্য।
  if (!process.env.SENT_API_KEY) return { ok: false, reason: "not-configured" };

  const message = otpText(code);
  const headers: Record<string, string> = { "x-api-key": process.env.SENT_API_KEY as string };
  if (process.env.SENT_PROFILE_ID) headers["x-profile-id"] = process.env.SENT_PROFILE_ID;
  return post(
    SENT_ENDPOINT,
    headers,
    { to: [toE164(to)], channel: ["whatsapp"], text: message },
    "sent"
  );
}
