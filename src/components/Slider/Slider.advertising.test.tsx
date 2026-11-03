import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import Slider from "./Slider";
import { fetchCarouselSlides } from "../../api/advertisingApi";

vi.mock("../../api/advertisingApi", () => ({ fetchCarouselSlides: vi.fn() }));

beforeEach(() => {
  vi.mocked(fetchCarouselSlides).mockReset();
  localStorage.clear();
  document.documentElement.removeAttribute("data-hero-ad");
});

const ad = (slot: number, storeSlug: string) => ({
  slot,
  url: `https://res.cloudinary.com/demo/image/upload/v1/ads/p${slot}.jpg`,
  storeSlug,
  storePath: `/store/${storeSlug}`,
});

describe("Slider advertising link", () => {
  it("ignores slots outside the five the carousel has", async () => {
    vi.mocked(fetchCarouselSlides).mockResolvedValue([ad(9, "shop-nine")]);
    const { container } = render(<Slider />);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(container.querySelector("img.slider__ad")).toBeNull();
  });

  it("updates Learn more for each slide and falls back to that merchant's store", async () => {
    vi.mocked(fetchCarouselSlides).mockResolvedValue([
      { ...ad(1, "shop-one"), link: "https://shop.example/collection" },
      { ...ad(2, "shop-two"), storePath: "/store/private/token-2" },
    ]);
    render(<Slider />);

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
    await waitFor(() =>
      expect(
        screen.queryByRole("link", { name: "Learn more" }),
      ).not.toBeInTheDocument(),
    );
  });
});
