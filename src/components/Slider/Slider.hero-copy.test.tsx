import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import Slider from "./Slider";
import { fetchCarouselSlides } from "../../api/advertisingApi";

vi.mock("../../api/advertisingApi", () => ({ fetchCarouselSlides: vi.fn() }));

beforeEach(() => {
  vi.mocked(fetchCarouselSlides).mockReset();
  vi.mocked(fetchCarouselSlides).mockResolvedValue([]);
  localStorage.clear();
  document.documentElement.removeAttribute("data-hero-ad");
});

describe("Slider hero copy", () => {
  it("updates with each photo and wraps to the first slide", () => {
    const { container } = render(<Slider />);
    const card = container.querySelector(".slider__headline");
    if (!card) throw new Error("Hero card is missing");
    const next = screen.getByRole("button", { name: "Next slide" });
    const firstCopy = card.textContent;
    let previousCopy = firstCopy;

    for (let i = 0; i < 4; i += 1) {
      fireEvent.click(next);
      expect(card.textContent).not.toBe(previousCopy);
      previousCopy = card.textContent;
    }

    fireEvent.click(next);
    expect(card.textContent).toBe(firstCopy);
  });
});
