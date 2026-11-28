import { afterEach, describe, expect, it, vi } from "vitest";
import { sendRegistrationOtpEmail } from "@/lib/mail";

const originalKey = process.env.RESEND_API_KEY;
const originalFrom = process.env.MAIL_FROM;

afterEach(() => {
  vi.unstubAllGlobals();
  if (originalKey === undefined) delete process.env.RESEND_API_KEY;
  else process.env.RESEND_API_KEY = originalKey;
  if (originalFrom === undefined) delete process.env.MAIL_FROM;
  else process.env.MAIL_FROM = originalFrom;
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

    expect(result).toEqual({ ok: true });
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

  it("কী না থাকলে মেইল পাঠায় না", async () => {
    delete process.env.RESEND_API_KEY;
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const result = await sendRegistrationOtpEmail({ to: "a@b.com", name: "A", code: "123456" });

    expect(result).toEqual({ ok: false, reason: "not-configured" });
    expect(fetchMock).not.toHaveBeenCalled();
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
