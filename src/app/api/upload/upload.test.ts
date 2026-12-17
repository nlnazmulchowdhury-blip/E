import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { POST } from "./route";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  sellerProfileFindUnique: vi.fn(),
}));

vi.mock("@/auth", () => ({ auth: mocks.auth }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    sellerProfile: { findUnique: mocks.sellerProfileFindUnique },
  },
}));

const CLOUDINARY_URL =
  "https://res.cloudinary.com/demo/image/upload/v1/temobay/photo.png";

function makeRequest(form?: FormData) {
  return new Request("http://localhost/api/upload", {
    method: "POST",
    body: form ?? new FormData(),
  });
}

function fileRequest(type: string, size = 10, purpose?: string) {
  const fd = new FormData();
  fd.append("file", new File([new Uint8Array(size)], "photo", { type }));
  if (purpose) fd.append("purpose", purpose);
  return makeRequest(fd);
}

function okResponse(url = CLOUDINARY_URL) {
  return new Response(
    JSON.stringify({ secure_url: url, public_id: "temobay/photo" }),
    {
      status: 200,
      headers: { "content-type": "application/json" },
    }
  );
}

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.clearAllMocks();
  mocks.sellerProfileFindUnique.mockResolvedValue(null);
  process.env.CLOUDINARY_CLOUD_NAME = "demo";
  process.env.CLOUDINARY_API_KEY = "123456789";
  process.env.CLOUDINARY_API_SECRET = "secret";
  fetchMock = vi.fn().mockResolvedValue(okResponse());
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env.CLOUDINARY_CLOUD_NAME;
  delete process.env.CLOUDINARY_API_KEY;
  delete process.env.CLOUDINARY_API_SECRET;
});

describe("POST /api/upload", () => {
  it("লগইন না করা ইউজার আপলোড করতে পারে না", async () => {
    mocks.auth.mockResolvedValue(null);

    const res = await POST(fileRequest("image/png"));

    expect(res.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("CUSTOMER আপলোড করতে পারে না", async () => {
    mocks.auth.mockResolvedValue({ user: { id: "u1", role: "CUSTOMER" } });

    const res = await POST(fileRequest("image/png"));

    expect(res.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("Cloudinary কনফিগার না থাকলে 503 দেয়", async () => {
    mocks.auth.mockResolvedValue({ user: { id: "a1", role: "ADMIN" } });
    delete process.env.CLOUDINARY_CLOUD_NAME;

    const res = await POST(fileRequest("image/png"));

    expect(res.status).toBe(503);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("ফাইল ছাড়া রিকোয়েস্ট ব্যর্থ হয়", async () => {
    mocks.auth.mockResolvedValue({ user: { id: "a1", role: "ADMIN" } });

    const res = await POST(makeRequest());

    expect(res.status).toBe(400);
    expect((await res.json()).error).toContain("ফাইল");
  });

  it("ছবি নয় এমন ফাইল বাতিল হয়", async () => {
    mocks.auth.mockResolvedValue({ user: { id: "a1", role: "ADMIN" } });

    const res = await POST(fileRequest("application/pdf"));

    expect(res.status).toBe(400);
    expect((await res.json()).error).toContain("JPG/PNG");
  });

  it("৫MB-এর বড় ছবি বাতিল হয়", async () => {
    mocks.auth.mockResolvedValue({ user: { id: "a1", role: "ADMIN" } });

    const res = await POST(fileRequest("image/png", 5 * 1024 * 1024 + 1));

    expect(res.status).toBe(400);
    expect((await res.json()).error).toContain("৫MB");
  });

  it("ADMIN বৈধ PNG আপলোড করলে admin ফোল্ডারে Cloudinary URL ফেরত আসে", async () => {
    mocks.auth.mockResolvedValue({ user: { id: "a1", role: "ADMIN" } });

    const res = await POST(fileRequest("image/png", 10, "products"));

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.url).toBe(CLOUDINARY_URL);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.cloudinary.com/v1_1/demo/image/upload");
    const body = init.body as FormData;
    expect(body.get("api_key")).toBe("123456789");
    expect(body.get("folder")).toBe("temobay/admin/products");
    expect(body.get("timestamp")).toBeTruthy();
    expect(String(body.get("signature"))).toMatch(/^[a-f0-9]{40}$/);
    expect(body.get("file")).toBeInstanceOf(File);
  });

  it("SELLER বৈধ JPEG আপলোড করলে নিজের ইউজারনেমের ফোল্ডারে যায়", async () => {
    mocks.auth.mockResolvedValue({ user: { id: "s1", role: "SELLER" } });
    mocks.sellerProfileFindUnique.mockResolvedValue({
      id: "sp1",
      status: "APPROVED",
      shop: { slug: "demo-store", username: "demouser" },
    });

    const res = await POST(fileRequest("image/jpeg", 10, "products"));

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.url).toBe(CLOUDINARY_URL);
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const body = init.body as FormData;
    expect(body.get("folder")).toBe("temobay/sellers/demouser/products");
  });

  it("শপের ছবি seller ইউজারনেম ফোল্ডারের shops-এ যায়", async () => {
    mocks.auth.mockResolvedValue({ user: { id: "s1", role: "SELLER" } });
    mocks.sellerProfileFindUnique.mockResolvedValue({
      id: "sp1",
      status: "APPROVED",
      shop: { slug: "demo-store", username: "demouser" },
    });

    const res = await POST(fileRequest("image/png", 10, "shops"));

    expect(res.status).toBe(200);
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const body = init.body as FormData;
    expect(body.get("folder")).toBe("temobay/sellers/demouser/shops");
  });

  it("ইউজারনেম না থাকলে শপ স্লাগ দিয়ে ফোল্ডার হয়", async () => {
    mocks.auth.mockResolvedValue({ user: { id: "s1", role: "SELLER" } });
    mocks.sellerProfileFindUnique.mockResolvedValue({
      id: "sp1",
      status: "APPROVED",
      shop: { slug: "demo-store", username: null },
    });

    const res = await POST(fileRequest("image/png", 10, "products"));

    expect(res.status).toBe(200);
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const body = init.body as FormData;
    expect(body.get("folder")).toBe("temobay/sellers/demo-store/products");
  });

  it("Cloudinary ব্যর্থ হলে 502 দেয়", async () => {
    mocks.auth.mockResolvedValue({ user: { id: "a1", role: "ADMIN" } });
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ error: { message: "boom" } }), {
        status: 400,
        headers: { "content-type": "application/json" },
      })
    );

    const res = await POST(fileRequest("image/png"));

    expect(res.status).toBe(502);
    expect((await res.json()).error).toBeTruthy();
  });
});
