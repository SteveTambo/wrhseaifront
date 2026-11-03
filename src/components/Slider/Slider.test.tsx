import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import Slider from "./Slider";
import { fetchCarouselSlides } from "../../api/advertisingApi";
import { startCarouselPrefetch } from "../../lib/carouselPrefetch";

vi.mock("../../api/advertisingApi", () => ({ fetchCarouselSlides: vi.fn() }));
beforeEach(() => {
  // The slider remembers the last answer in localStorage.
  vi.mocked(fetchCarouselSlides).mockClear();
  localStorage.clear();
  document.documentElement.removeAttribute("data-hero-ad");
  vi.mocked(fetchCarouselSlides).mockResolvedValue([]);
});

// Throws when the element is missing so the failure names the selector.
const queryRequired = <T extends Element = HTMLElement>(
  root: ParentNode,
  selector: string,
): T => {
  const el = root.querySelector<T>(selector);
  if (!el) throw new Error(`No element matches ${selector}`);
  return el;
};

const track = (root: HTMLElement) => queryRequired(root, ".container");

const storedSlides = () =>
  JSON.parse(localStorage.getItem("wrhse_carousel") ?? "null").slides;

describe("Slider", () => {
  it("loads only the first slide eagerly", () => {
    const { container } = render(<Slider />);
    expect(screen.getByText("Editor's pick")).toHaveClass("slider__editorPick");
    const images = container.querySelectorAll("img");
    expect(images).toHaveLength(5);
    expect(images[0]).toHaveAttribute("loading", "eager");
    expect(images[0]).toHaveAttribute("fetchpriority", "high");
    expect(images[0]).toHaveAttribute("src", "/img/hero-1-1600.jpg");
    for (const img of Array.from(images).slice(1)) {
      expect(img).toHaveAttribute("loading", "lazy");
      expect(img).toHaveAttribute("decoding", "async");
    }
    expect(container.querySelector("source")).toHaveAttribute(
      "srcset",
      "/img/hero-1-800.webp 800w, /img/hero-1-1600.webp 1600w",
    );
  });

  it("moves forward and wraps from the last slide to the first", () => {
    const { container } = render(<Slider />);
    const next = screen.getByRole("button", { name: "Next slide" });
    for (let i = 0; i < 4; i += 1) fireEvent.click(next);
    expect(track(container)).toHaveClass("container--slide-4");
    fireEvent.click(next);
    expect(track(container)).toHaveClass("container--slide-0");
  });

  it("moves back and wraps from the first slide to the last", () => {
    const { container } = render(<Slider />);
    const prev = screen.getByRole("button", { name: "Previous slide" });
    fireEvent.click(prev);
    expect(track(container)).toHaveClass("container--slide-4");
    fireEvent.click(prev);
    expect(track(container)).toHaveClass("container--slide-3");
  });

  it("responds to the keyboard", () => {
    const { container } = render(<Slider />);
    fireEvent.keyDown(screen.getByRole("button", { name: "Next slide" }), {
      key: "Enter",
    });
    expect(track(container)).toHaveClass("container--slide-1");
    fireEvent.keyDown(screen.getByRole("button", { name: "Previous slide" }), {
      key: " ",
    });
    expect(track(container)).toHaveClass("container--slide-0");
  });

  describe("advertising", () => {
    const ad = (slot: number, name = "Brand", storeSlug = `shop-${slot}`) => ({
      slot,
      url:
        "https://res.cloudinary.com/demo/image/upload/v1/ads/p" + slot + ".jpg",
      alt: name,
      storeSlug,
      storePath: `/store/${storeSlug}`,
    });

    it("puts a live advertisement in its slot and keeps the default photos elsewhere", async () => {
      vi.mocked(fetchCarouselSlides).mockResolvedValue([ad(2), ad(4, "Other")]);
      const { container } = render(<Slider />);
      await waitFor(() =>
        expect(container.querySelectorAll("img.slider__ad")).toHaveLength(2),
      );
      const images = container.querySelectorAll("img");
      expect(images).toHaveLength(5);
      expect(images[0]).toHaveAttribute("src", "/img/hero-1-1600.jpg");
      expect(images[1]).toHaveAttribute("alt", "Brand");
      expect(images[1].getAttribute("src")).toContain(
        "/upload/w_1600,q_auto,f_auto/v1/ads/p2.jpg",
      );
      expect(images[1].getAttribute("srcset")).toContain("w_800");
      expect(images[3]).toHaveAttribute("alt", "Other");
      expect(images[4]).toHaveAttribute("src", "/img/hero-5-1600.jpg");
    });

    it("falls back to the default photo when an advertisement will not load", async () => {
      vi.mocked(fetchCarouselSlides).mockResolvedValue([ad(1)]);
      const { container } = render(<Slider />);
      const broken = await waitFor(() =>
        queryRequired<HTMLImageElement>(container, "img.slider__ad"),
      );
      fireEvent.error(broken);
      await waitFor(() =>
        expect(container.querySelector("img.slider__ad")).toBeNull(),
      );
      expect(container.querySelectorAll("img")[0]).toHaveAttribute(
        "src",
        "/img/hero-1-1600.jpg",
      );
    });

    it("updates Learn more for each slide and falls back to that merchant's store", async () => {
      vi.mocked(fetchCarouselSlides).mockResolvedValue([
        {
          ...ad(1),
          link: "https://shop.example/collection",
        },
        {
          ...ad(2, "Second brand", "second-shop"),
          storePath: "/store/private/token-2",
        },
      ]);
      const { container } = render(<Slider />);
      let learnMore = await screen.findByRole("link", { name: "Learn more" });
      expect(learnMore).toHaveAttribute(
        "href",
        "https://shop.example/collection",
      );
      expect(learnMore).toHaveAttribute("target", "_blank");
      expect(learnMore).toHaveAttribute("rel", "noopener noreferrer");
      expect(learnMore).toHaveClass("slider__learnMore");
      fireEvent.click(screen.getByRole("button", { name: "Next slide" }));
      learnMore = screen.getByRole("link", { name: "Learn more" });
      expect(learnMore).toHaveAttribute("href", "/store/private/token-2");
      expect(learnMore).not.toHaveAttribute("target");
      fireEvent.click(screen.getByRole("button", { name: "Next slide" }));
      expect(
        screen.queryByRole("link", { name: "Learn more" }),
      ).not.toBeInTheDocument();
      expect(container.querySelectorAll("img.slider__ad")).toHaveLength(2);
    });

    it("shows the remembered advertisement before the API has answered", async () => {
      localStorage.setItem(
        "wrhse_carousel",
        JSON.stringify({ at: Date.now(), slides: [ad(1, "Remembered")] }),
      );
      // The request never settles: only the remembered answer can be on screen.
      vi.mocked(fetchCarouselSlides).mockReturnValue(new Promise(() => {}));
      const { container } = render(<Slider />);

      const shown = container.querySelector("img.slider__ad");
      expect(shown).toHaveAttribute("alt", "Remembered");
    });

    it("keeps the default photo under the first slot's advertisement", async () => {
      vi.mocked(fetchCarouselSlides).mockResolvedValue([ad(1)]);
      const { container } = render(<Slider />);
      await waitFor(() =>
        expect(container.querySelector("img.slider__ad")).not.toBeNull(),
      );
      const firstSlot = queryRequired(container, ".slider__slot");
      expect(firstSlot.querySelector("img.slider__ad")).not.toBeNull();
      expect(firstSlot.querySelector("picture img")).toHaveAttribute(
        "src",
        "/img/hero-1-1600.jpg",
      );
    });

    it("fades the photo in once it has loaded", async () => {
      vi.mocked(fetchCarouselSlides).mockResolvedValue([ad(1)]);
      const { container } = render(<Slider />);
      const img = await waitFor(() =>
        queryRequired<HTMLImageElement>(container, "img.slider__ad"),
      );
      expect(img).not.toHaveClass("isLoaded");
      fireEvent.load(img);
      await waitFor(() => expect(img).toHaveClass("isLoaded"));
      expect(img).not.toHaveClass("isInstant");
    });

    it("remembers each answer, including that none are live", async () => {
      vi.mocked(fetchCarouselSlides).mockResolvedValue([ad(2)]);
      render(<Slider />);
      await waitFor(() => expect(storedSlides()).toHaveLength(1));

      vi.mocked(fetchCarouselSlides).mockResolvedValue([]);
      render(<Slider />);
      await waitFor(() => expect(storedSlides()).toHaveLength(0));
    });

    it("does not treat a failed request as 'no advertisements'", async () => {
      localStorage.setItem(
        "wrhse_carousel",
        JSON.stringify({ at: Date.now(), slides: [ad(1)] }),
      );
      vi.mocked(fetchCarouselSlides).mockRejectedValue(new Error("offline"));
      const { container } = render(<Slider />);
      await new Promise((resolve) => setTimeout(resolve, 0));

      expect(container.querySelector("img.slider__ad")).not.toBeNull();
      expect(storedSlides()).toHaveLength(1);
    });

    it("takes over the request the page started before hydration instead of sending a second", async () => {
      vi.mocked(fetchCarouselSlides).mockResolvedValue([ad(2)]);
      startCarouselPrefetch();
      const { container } = render(<Slider />);
      await waitFor(() =>
        expect(container.querySelector("img.slider__ad")).not.toBeNull(),
      );
      expect(fetchCarouselSlides).toHaveBeenCalledTimes(1);
    });

    it("brings the default first photo back when the API says no ad is live", async () => {
      document.documentElement.setAttribute("data-hero-ad", "1");
      localStorage.setItem(
        "wrhse_carousel",
        JSON.stringify({ at: Date.now(), slides: [ad(1)] }),
      );
      vi.mocked(fetchCarouselSlides).mockResolvedValue([]);
      render(<Slider />);

      await waitFor(() =>
        expect(document.documentElement).not.toHaveAttribute("data-hero-ad"),
      );
    });

    it("shows a photo the browser already has at once, without looping on renders", async () => {
      // jsdom never loads images, so say this one is already complete: the
      // ref callback then reports it loaded on every commit, which must settle.
      const complete = vi
        .spyOn(HTMLImageElement.prototype, "complete", "get")
        .mockReturnValue(true);
      const width = vi
        .spyOn(HTMLImageElement.prototype, "naturalWidth", "get")
        .mockReturnValue(1600);
      localStorage.setItem(
        "wrhse_carousel",
        JSON.stringify({ at: Date.now(), slides: [ad(1)] }),
      );
      vi.mocked(fetchCarouselSlides).mockResolvedValue([ad(1)]);
      const { container } = render(<Slider />);
      const img = queryRequired<HTMLImageElement>(container, "img.slider__ad");
      await waitFor(() => expect(img).toHaveClass("isLoaded", "isInstant"));
      complete.mockRestore();
      width.mockRestore();
    });

    it("keeps the default hidden until the remembered photo has loaded", async () => {
      document.documentElement.setAttribute("data-hero-ad", "1");
      localStorage.setItem(
        "wrhse_carousel",
        JSON.stringify({ at: Date.now(), slides: [ad(1)] }),
      );
      vi.mocked(fetchCarouselSlides).mockResolvedValue([ad(1)]);
      const { container } = render(<Slider />);
      const img = queryRequired<HTMLImageElement>(container, "img.slider__ad");
      await new Promise((resolve) => setTimeout(resolve, 20));
      expect(document.documentElement).toHaveAttribute("data-hero-ad", "1");

      fireEvent.load(img);
      await waitFor(() =>
        expect(document.documentElement).not.toHaveAttribute("data-hero-ad"),
      );
    });

    it("ignores slots outside the five the carousel has", async () => {
      vi.mocked(fetchCarouselSlides).mockResolvedValue([ad(9)]);
      const { container } = render(<Slider />);
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(container.querySelector("img.slider__ad")).toBeNull();
    });
  });
});
