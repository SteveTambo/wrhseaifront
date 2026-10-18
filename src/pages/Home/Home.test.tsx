import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import Home from "./Home";

vi.mock("../../components/Slider/Slider", () => ({
  default: () => <div data-testid="slider" />,
}));

vi.mock("../../components/AreaTiles/AreaTiles", () => ({
  default: () => <div data-testid="area-tiles" />,
}));

vi.mock("../../components/Contact/Contact", () => ({
  default: () => <div data-testid="contact" />,
}));

vi.mock("../../components/FeaturedProducts/FeaturedProducts", () => ({
  default: ({
    title,
    query,
    className = "",
    eyebrow,
    browseHref,
    browseLabel,
  }: {
    title: string;
    query: unknown;
    className?: string;
    eyebrow: string;
    browseHref: string;
    browseLabel: string;
  }) => (
    <section
      data-testid="featured-products"
      data-title={title}
      data-query={JSON.stringify(query)}
      data-class={className}
      data-eyebrow={eyebrow}
      data-browse-href={browseHref}
      data-browse-label={browseLabel}
    />
  ),
}));

describe("Home area spotlights", () => {
  it("places distinct Beauty and Food product sections after Trending", () => {
    render(<Home />);

    const sections = screen.getAllByTestId("featured-products");
    const titles = sections.map((section) => section.dataset.title);
    const trendingIndex = titles.indexOf("Trending products");
    const beauty = sections.find(
      (section) => section.dataset.title === "Beauty",
    );
    const food = sections.find((section) => section.dataset.title === "Food");

    expect(titles.slice(trendingIndex, trendingIndex + 5)).toEqual([
      "Trending products",
      "Cinema",
      "Beauty",
      "Food",
      "Events",
    ]);
    expect(beauty).toHaveAttribute("data-query", '{"areaSlug":"beauty"}');
    expect(beauty).toHaveAttribute(
      "data-class",
      expect.stringContaining("featuredProducts--beauty"),
    );
    expect(beauty).toHaveAttribute("data-eyebrow", "THE BEAUTY EDIT");
    expect(beauty).toHaveAttribute("data-browse-href", "/area/beauty");
    expect(beauty).toHaveAttribute("data-browse-label", "Explore Beauty");
    expect(food).toHaveAttribute("data-query", '{"areaSlug":"food"}');
    expect(food).toHaveAttribute(
      "data-class",
      expect.stringContaining("featuredProducts--food"),
    );
    expect(food).toHaveAttribute("data-eyebrow", "ORDER · SCAN · COLLECT");
    expect(food).toHaveAttribute("data-browse-href", "/area/food");
  });
});
