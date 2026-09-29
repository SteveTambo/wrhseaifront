// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import FeaturedProducts from "./FeaturedProducts";

vi.mock("@tanstack/react-query", () => ({
  useQuery: () => ({ data: [], isPending: false, isError: false }),
}));

vi.mock("../../api/marketplaceApi", () => ({ fetchProducts: vi.fn() }));

describe("FeaturedProducts specialty placeholders", () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    {
      name: "Beauty",
      slug: "beauty",
      illustrations: ["serum", "cream", "dropper", "lipstick"],
    },
    {
      name: "Food",
      slug: "food",
      illustrations: ["burger", "drink", "fries", "wrap"],
    },
  ])(
    "uses $name artwork when its product row is empty",
    ({ name, slug, illustrations }) => {
      vi.stubGlobal(
        "ResizeObserver",
        class {
          observe() {}
          disconnect() {}
        },
      );

      render(
        <FeaturedProducts
          title={name}
          description="Area products"
          query={{ areaSlug: slug }}
        />,
      );

      expect(
        screen.getAllByRole("img").map((image) => image.dataset.illustration),
      ).toEqual(illustrations);
      expect(screen.getAllByText("SOON")).toHaveLength(4);
    },
  );
});
