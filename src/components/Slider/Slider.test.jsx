// @ts-nocheck
import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import Slider from "./Slider";
import { fetchCarouselSlides } from "../../api/advertisingApi";

vi.mock("../../api/advertisingApi", () => ({ fetchCarouselSlides: vi.fn() }));
beforeEach(() => vi.mocked(fetchCarouselSlides).mockResolvedValue([]));

/** @param {HTMLElement} root */
const track = (root) =>
  /** @type {HTMLElement} */ (root.querySelector(".container"));

describe("Slider", () => {
  it("loads only the first slide eagerly", () => {
    const { container } = render(<Slider />);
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
    const ad = (slot, name = "Brand") => ({
      slot,
      url:
        "https://res.cloudinary.com/demo/image/upload/v1/ads/p" + slot + ".jpg",
      alt: name,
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
      const broken = await waitFor(() => {
        const img = container.querySelector("img.slider__ad");
        expect(img).not.toBeNull();
        return img;
      });
      fireEvent.error(broken);
      await waitFor(() =>
        expect(container.querySelector("img.slider__ad")).toBeNull(),
      );
      expect(container.querySelectorAll("img")[0]).toHaveAttribute(
        "src",
        "/img/hero-1-1600.jpg",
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
