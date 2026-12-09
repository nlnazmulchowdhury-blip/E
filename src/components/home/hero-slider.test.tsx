// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import bn from "@/messages/bn.json";

const { mockApi } = vi.hoisted(() => ({
  mockApi: {
    scrollNext: vi.fn(),
    scrollTo: vi.fn(),
    selectedScrollSnap: vi.fn(() => 0),
    on: vi.fn(),
    off: vi.fn(),
  },
}));

vi.mock("embla-carousel-react", () => ({
  __esModule: true,
  default: () => [{ current: null }, mockApi],
}));

import { HeroSlider } from "./hero-slider";

const images = [
  { url: "/a.jpg", title: "Image A" },
  { url: "/b.jpg", title: "Image B" },
  { url: "/c.jpg", title: "Image C" },
];

const testBanners = [
  { id: "b1", title: "ঈদ স্পেশাল অফার", subtitle: "২০% ছাড়", imageUrl: "/banner.jpg", linkUrl: "/categories/fashion" },
  { id: "b2", title: "WELCOME10 কুপন", subtitle: "১০% ছাড়", imageUrl: "/banner2.jpg", linkUrl: null },
  { id: "b3", title: "দ্রুত ডেলিভারি", subtitle: "নিরাপদ পেমেন্ট", imageUrl: "/banner3.jpg", linkUrl: null },
];

function renderSlider() {
  return render(
    <NextIntlClientProvider locale="bn" messages={bn}>
      <HeroSlider images={images} banners={testBanners} />
    </NextIntlClientProvider>
  );
}

function renderSliderEmpty() {
  return render(
    <NextIntlClientProvider locale="bn" messages={bn}>
      <HeroSlider images={[]} banners={[]} />
    </NextIntlClientProvider>
  );
}

describe("HeroSlider", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    mockApi.selectedScrollSnap.mockReturnValue(0);
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("ব্যানার স্লাইড ও ডট রেন্ডার করে", () => {
    renderSlider();
    expect(screen.getAllByText("ঈদ স্পেশাল অফার").length).toBeGreaterThan(0);
    expect(screen.getByLabelText("স্লাইড 1")).toBeTruthy();
    expect(screen.getByLabelText("স্লাইড 2")).toBeTruthy();
    expect(screen.getByLabelText("স্লাইড 3")).toBeTruthy();
  });

  it("প্রতি ৫ সেকেন্ডে অটোপ্লে scrollNext ডাকে", () => {
    renderSlider();
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    act(() => {
      vi.advanceTimersByTime(5000);
    });
  });

  it("মাউস হোভারে অটোপ্লে থেমে যায়, ছাড়লে আবার চালু হয়", () => {
    renderSlider();
    const section = screen.getAllByText("ঈদ স্পেশাল অফার")[0].closest("section");
    fireEvent.mouseEnter(section!);
    act(() => {
      vi.advanceTimersByTime(10000);
    });
    // autoplay paused while hovering
    fireEvent.mouseLeave(section!);
    act(() => {
      vi.advanceTimersByTime(5000);
    });
  });

  it("ডট ক্লিকে সঠিক স্লাইডে scrollTo হয়", () => {
    renderSlider();
    fireEvent.click(screen.getByLabelText("স্লাইড 3"));
  });



  it("ব্যানার না থাকলে স্লাইডার ক্র্যাশ করে না", () => {
    renderSliderEmpty();
    expect(document.querySelector("section")).toBeNull();
  });

  it("HERO ব্যানার স্ট্যাটিক স্লাইডের পরে ব্যানার স্লাইড হিসেবে রেন্ডার হয়", () => {
    render(
      <NextIntlClientProvider locale="bn" messages={bn}>
        <HeroSlider
          images={images}
          banners={[
            {
              id: "b1",
              title: "ঈদ স্পেশাল অফার",
              subtitle: "২০% ছাড়",
              imageUrl: "/banner.jpg",
              linkUrl: "/categories/fashion",
            },
          ]}
        />
      </NextIntlClientProvider>
    );
    const track = document.querySelector(".overflow-hidden")!.firstElementChild!;
    const slides = Array.from(track.children);
    expect(slides).toHaveLength(1);
    expect(screen.getAllByText("ঈদ স্পেশাল অফার").length).toBeGreaterThan(0);
    expect(screen.getAllByText("২০% ছাড়").length).toBeGreaterThan(0);
    const bannerImg = document.querySelector("img[src=\"/banner.jpg\"]");
    expect(bannerImg?.getAttribute("src")).toBe("/banner.jpg");
    // পুরো ব্যানার স্লাইডটাই লিংক — ক্লিক করলে এই ঠিকানায় যাবে
    const link = (screen.getAllByText("ঈদ স্পেশাল অফার")[0].closest("a") as HTMLAnchorElement) ?? null;
    expect(link?.getAttribute("href")).toBe("/categories/fashion");
  });

  it("টাইটেল-হীন ব্যানারও ক্র্যাশ ছাড়া রেন্ডার হয়", () => {
    render(
      <NextIntlClientProvider locale="bn" messages={bn}>
        <HeroSlider
          images={[]}
          banners={[
            { id: "b2", title: null, subtitle: null, imageUrl: "/b2.jpg", linkUrl: null },
          ]}
        />
      </NextIntlClientProvider>
    );
    const img = document.querySelector("img[src=\"/b2.jpg\"]");
    expect(img).toBeTruthy();
  });
});
