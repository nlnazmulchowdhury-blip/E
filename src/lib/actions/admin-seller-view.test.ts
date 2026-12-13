import { describe, it, expect, vi, beforeEach } from "vitest";
import { openSellerPanel, closeSellerPanel } from "./admin-seller-view";
import { ADMIN_SELLER_VIEW_COOKIE } from "@/lib/seller-context";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  redirect: vi.fn(),
  revalidatePath: vi.fn(),
  cookieStore: {
    get: vi.fn(),
    set: vi.fn(),
    delete: vi.fn(),
  },
  prisma: {
    sellerProfile: { findUnique: vi.fn() },
  },
}));

vi.mock("@/auth", () => ({ auth: mocks.auth }));
vi.mock("next/navigation", () => ({
  redirect: (...args: unknown[]) => {
    mocks.redirect(...args);
    const e = new Error("NEXT_REDIRECT") as Error & { digest: string };
    e.digest = "NEXT_REDIRECT";
    throw e;
  },
}));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("next/headers", () => ({ cookies: async () => mocks.cookieStore }));
vi.mock("@/lib/prisma", () => ({ prisma: mocks.prisma }));

const approved = {
  id: "sp-1",
  status: "APPROVED",
  deletedAt: null,
  shop: { id: "shop-1" },
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.auth.mockResolvedValue({ user: { id: "admin-1", role: "ADMIN" } });
  mocks.prisma.sellerProfile.findUnique.mockResolvedValue(approved);
  mocks.cookieStore.get.mockReturnValue(undefined);
});

describe("openSellerPanel", () => {
  it("APPROVED সেলারে কুকি সেট করে /seller-এ নেয়", async () => {
    await expect(openSellerPanel("sp-1")).rejects.toMatchObject({ digest: "NEXT_REDIRECT" });

    expect(mocks.cookieStore.set).toHaveBeenCalledWith(
      ADMIN_SELLER_VIEW_COOKIE,
      "sp-1",
      expect.objectContaining({ httpOnly: true, path: "/", maxAge: 60 * 60 * 4 })
    );
    expect(mocks.redirect).toHaveBeenCalledWith("/seller");
  });

  it("লগআউট অবস্থায় /login-এ পাঠায়, কুকি সেট হয় না", async () => {
    mocks.auth.mockResolvedValue(null);
    await expect(openSellerPanel("sp-1")).rejects.toMatchObject({ digest: "NEXT_REDIRECT" });
    expect(mocks.redirect).toHaveBeenCalledWith("/login");
    expect(mocks.cookieStore.set).not.toHaveBeenCalled();
  });

  it("সেলার নিজে ডাকলে /access-denied-এ যায়, কুকি সেট হয় না", async () => {
    mocks.auth.mockResolvedValue({ user: { id: "u-2", role: "SELLER" } });
    await expect(openSellerPanel("sp-1")).rejects.toMatchObject({ digest: "NEXT_REDIRECT" });
    expect(mocks.redirect).toHaveBeenCalledWith("/access-denied");
    expect(mocks.cookieStore.set).not.toHaveBeenCalled();
  });

  it("PENDING সেলারে ঢোকা যায় না", async () => {
    mocks.prisma.sellerProfile.findUnique.mockResolvedValue({ ...approved, status: "PENDING" });
    await expect(openSellerPanel("sp-1")).rejects.toMatchObject({ digest: "NEXT_REDIRECT" });
    expect(mocks.redirect).toHaveBeenCalledWith("/admin/sellers/sp-1");
    expect(mocks.cookieStore.set).not.toHaveBeenCalled();
  });

  it("ডিলিট করা বা শপহীন সেলারে ঢোকা যায় না", async () => {
    mocks.prisma.sellerProfile.findUnique.mockResolvedValue({
      ...approved,
      deletedAt: new Date(),
    });
    await expect(openSellerPanel("sp-1")).rejects.toMatchObject({ digest: "NEXT_REDIRECT" });
    expect(mocks.cookieStore.set).not.toHaveBeenCalled();

    mocks.redirect.mockClear();
    mocks.prisma.sellerProfile.findUnique.mockResolvedValue({ ...approved, shop: null });
    await expect(openSellerPanel("sp-1")).rejects.toMatchObject({ digest: "NEXT_REDIRECT" });
    expect(mocks.redirect).toHaveBeenCalledWith("/admin/sellers/sp-1");
  });
});

describe("closeSellerPanel", () => {
  it("কুকি মুছে সেলার ডিটেইলে ফেরে", async () => {
    mocks.cookieStore.get.mockReturnValue({ value: "sp-1" });
    await expect(closeSellerPanel()).rejects.toMatchObject({ digest: "NEXT_REDIRECT" });
    expect(mocks.cookieStore.delete).toHaveBeenCalledWith(ADMIN_SELLER_VIEW_COOKIE);
    expect(mocks.redirect).toHaveBeenCalledWith("/admin/sellers/sp-1");
  });

  it("কুকি না থাকলে সেলার লিস্টে ফেরে", async () => {
    await expect(closeSellerPanel()).rejects.toMatchObject({ digest: "NEXT_REDIRECT" });
    expect(mocks.redirect).toHaveBeenCalledWith("/admin/sellers");
  });

  it("নন-অ্যাডমিন কুকি মুছতে পারে না", async () => {
    mocks.auth.mockResolvedValue({ user: { id: "u-2", role: "SELLER" } });
    await expect(closeSellerPanel()).rejects.toMatchObject({ digest: "NEXT_REDIRECT" });
    expect(mocks.redirect).toHaveBeenCalledWith("/access-denied");
    expect(mocks.cookieStore.delete).not.toHaveBeenCalled();
  });
});
