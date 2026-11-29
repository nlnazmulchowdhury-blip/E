import { afterEach, describe, expect, it, vi } from "vitest";
import { sendRegistrationOtpEmail } from "@/lib/mail";

const originalKey = process.env.RESEND_API_KEY;
const originalFrom = process.env.MAIL_FROM;
const originalSupabaseUrl = process.env.SUPABASE_URL;
const originalSupabaseKey = process.env.SUPABASE_PUBLISHABLE_KEY;

afterEach(() => {
  vi.unstubAllGlobals();
  if (originalKey === undefined) delete process.env.RESEND_API_KEY;
  else process.env.RESEND_API_KEY = originalKey;
  if (originalFrom === undefined) delete process.env.MAIL_FROM;
  else process.env.MAIL_FROM = originalFrom;
  if (originalSupabaseUrl === undefined) delete process.env.SUPABASE_URL;
  else process.env.SUPABASE_URL = originalSupabaseUrl;
  if (originalSupabaseKey === undefined) delete process.env.SUPABASE_PUBLISHABLE_KEY;
  else process.env.SUPABASE_PUBLISHABLE_KEY = originalSupabaseKey;
});

describe("sendRegistrationOtpEmail", () => {
  it("ইউজারের দেওয়া ইমেইলেই পাঠায়", async () => {
    process.env.RESEND_API_KEY = "test-key";
    delete process.env.MAIL_FROM;

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ id: "mail_1" }), { status: 200 })
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await sendRegistrationOtpEmail({
      to: "shopper@example.com",
      name: "Shopper",
      code: "123456",
    });

    expect(result).toEqual({ ok: true, via: "resend" });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.resend.com/emails");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer test-key");

    const body = JSON.parse(String(init.body));
    expect(body.to).toEqual(["shopper@example.com"]);
    expect(body.subject).toContain("123456");
    expect(body.html).toContain("123456");
  });

  it("MAIL_FROM সেট থাকলে সেটাই প্রেরক হয়", async () => {
    process.env.RESEND_API_KEY = "test-key";
    process.env.MAIL_FROM = "TemoBay <otp@temobay.com>";

    const fetchMock = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    await sendRegistrationOtpEmail({ to: "a@b.com", name: "A", code: "000111" });

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(JSON.parse(String(init.body)).from).toBe("TemoBay <otp@temobay.com>");
  });

  it("কোনো প্রোভাইডার না থাকলে মেইল পাঠায় না", async () => {
    delete process.env.RESEND_API_KEY;
    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_PUBLISHABLE_KEY;
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const result = await sendRegistrationOtpEmail({ to: "a@b.com", name: "A", code: "123456" });

    expect(result).toEqual({ ok: false, reason: "not-configured" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("Resend না থাকলে Supabase Auth দিয়ে OTP পাঠায়", async () => {
    delete process.env.RESEND_API_KEY;
    process.env.SUPABASE_URL = "https://demo.supabase.co/";
    process.env.SUPABASE_PUBLISHABLE_KEY = "sb_publishable_demo";

    const fetchMock = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await sendRegistrationOtpEmail({ to: "a@b.com", name: "A", code: "123456" });

    expect(result).toEqual({ ok: true, via: "supabase" });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://demo.supabase.co/auth/v1/otp");
    expect((init.headers as Record<string, string>).apikey).toBe("sb_publishable_demo");
    expect(JSON.parse(String(init.body))).toEqual({ email: "a@b.com", create_user: true });
  });

  it("Supabase-এর ব্যর্থতা কোডসহ ফেরত দেয়", async () => {
    delete process.env.RESEND_API_KEY;
    process.env.SUPABASE_URL = "https://demo.supabase.co";
    process.env.SUPABASE_PUBLISHABLE_KEY = "sb_publishable_demo";

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({ code: 403, error_code: "email_address_not_authorized" }),
          { status: 403 }
        )
      )
    );

    const result = await sendRegistrationOtpEmail({ to: "a@b.com", name: "A", code: "123456" });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toBe("provider-error");
      expect(result.code).toBe("email_address_not_authorized");
    }
  });

  it("প্রোভাইডার এরর ফেরত দেয়", async () => {
    process.env.RESEND_API_KEY = "test-key";
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("domain not verified", { status: 403 }))
    );

    const result = await sendRegistrationOtpEmail({ to: "a@b.com", name: "A", code: "123456" });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toBe("provider-error");
      expect(result.detail).toContain("403");
    }
  });
});
