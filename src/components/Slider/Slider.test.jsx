import React from "react";
import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import Slider from "./Slider";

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
});
