import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, within } from "@testing-library/react";
import Slider from "./Slider";
import { fetchCarouselSlides } from "../../api/advertisingApi";

vi.mock("../../api/advertisingApi", () => ({ fetchCarouselSlides: vi.fn() }));

// Slides 2 to 5 stay content-visibility: hidden (Slider.scss) until the slider
// is armed, so their photos don't load alongside the first one.
describe("Slider photo arming", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.mocked(fetchCarouselSlides).mockResolvedValue([]);
  });
  afterEach(() => vi.useRealTimers());

  const sliderRoot = (container: HTMLElement) => {
    const root = container.querySelector(".slider");
    if (!root) throw new Error("slider root is missing");
    return root;
  };

  it("arms 2.5 seconds after the page has loaded", () => {
    vi.useFakeTimers();
    const { container } = render(<Slider />);
    expect(sliderRoot(container)).not.toHaveClass("slider--armed");
    act(() => {
      window.dispatchEvent(new Event("load"));
      vi.advanceTimersByTime(2500);
    });
    expect(sliderRoot(container)).toHaveClass("slider--armed");
  });

  it("arms at once on the first arrow tap", () => {
    const { container } = render(<Slider />);
    expect(sliderRoot(container)).not.toHaveClass("slider--armed");
    fireEvent.click(
      within(container).getByRole("button", { name: "Next slide" }),
    );
    expect(sliderRoot(container)).toHaveClass("slider--armed");
  });
});
