import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import * as reactQuery from "@tanstack/react-query";
import type { UseQueryOptions } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import FeaturedProducts, { fetchFeaturedProducts } from "./FeaturedProducts";
import { fetchProducts } from "../../api/marketplaceApi";

type QueryOptions = UseQueryOptions<
  unknown,
  unknown,
  unknown,
  readonly unknown[]
>;

const spyOnUseQuery = () => {
  const calls: QueryOptions[] = [];
  vi.spyOn(reactQuery, "useQuery").mockImplementation(((
    options: QueryOptions,
  ) => {
    calls.push(options);
    return { data: [], isPending: false, isError: false };
  }) as unknown as typeof reactQuery.useQuery);
  return calls;
};

vi.mock("@tanstack/react-query", async (importOriginal) => ({
  ...(await importOriginal()),
  useQuery: () => ({ data: [], isPending: false, isError: false }),
}));

vi.mock("../../api/marketplaceApi", () => ({ fetchProducts: vi.fn() }));
vi.mock("../../lib/detectCountry", () => ({
  cachedCountry: () => undefined,
  detectCountry: vi.fn(async () => "us"),
}));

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
    {
      name: "Cinema",
      slug: "cinema",
      illustrations: ["ticket", "popcorn", "clapper", "reel"],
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

describe("FeaturedProducts browse links", () => {
  it("provides a custom mobile glyph on every browse link", () => {
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        disconnect() {}
      },
    );

    render(
      <MemoryRouter>
        <FeaturedProducts
          title="Beauty"
          description="Beauty picks"
          query={{ areaSlug: "beauty" }}
          browseHref="/area/beauty"
          browseLabel="Explore Beauty"
          className="featuredProducts--spotlight featuredProducts--beauty"
        />
      </MemoryRouter>,
    );

    const browseLink = screen.getByRole("link", { name: /Explore Beauty/ });
    expect(browseLink).toHaveAttribute("href", "/area/beauty");
    expect(
      browseLink.querySelector(".featuredBrowseMobileGlyph path"),
    ).toBeTruthy();
  });
});

describe("FeaturedProducts country", () => {
  it("asks for the buyer's country, and waits until it is known", async () => {
    const calls = spyOnUseQuery();
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        disconnect() {}
      },
    );
    render(
      <FeaturedProducts
        title="Featured"
        description="Row"
        query={{ type: "featured" }}
      />,
    );
    await screen.findAllByText("SOON");
    const first = calls[0];
    expect(first.enabled).toBe(false);
    expect(first.queryKey).toEqual([
      "products",
      "featured",
      { type: "featured" },
      undefined,
    ]);
    const later = calls.at(-1);
    expect(later?.enabled).toBe(true);
    expect(later?.queryKey.at(-1)).toBe("US");
  });

  describe("FeaturedProducts global fallback", () => {
    it("loads the global featured feed when the country feed is empty", async () => {
      vi.mocked(fetchProducts)
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([
          {
            id: 1,
            title: "Global featured item",
            price: 10,
          },
        ]);

      const products = await fetchFeaturedProducts(
        { type: "featured" },
        "US",
        true,
      );

      expect(products).toEqual([
        {
          id: 1,
          title: "Global featured item",
          price: 10,
        },
      ]);
      expect(fetchProducts).toHaveBeenNthCalledWith(1, {
        type: "featured",
        buyerCountry: "US",
        pageSize: 12,
      });
      expect(fetchProducts).toHaveBeenNthCalledWith(2, {
        type: "featured",
        globalOnly: "true",
        pageSize: 12,
      });
    });
  });

  describe("FeaturedProducts lazy loading", () => {
    it("holds its request until the row nears the viewport", async () => {
      const calls = spyOnUseQuery();
      let notify: IntersectionObserverCallback | undefined;
      vi.stubGlobal(
        "ResizeObserver",
        class {
          observe() {}
          disconnect() {}
        },
      );
      vi.stubGlobal(
        "IntersectionObserver",
        class {
          constructor(callback: IntersectionObserverCallback) {
            notify = callback;
          }
          observe() {}
          disconnect() {}
        },
      );
      render(
        <FeaturedProducts
          title="Events"
          description="Row"
          query={{ eventStage: "any" }}
        />,
      );
      await new Promise((resolve) => setTimeout(resolve, 20));
      expect(calls.every((call) => call.enabled === false)).toBe(true);

      await act(async () =>
        notify?.(
          [{ isIntersecting: true }] as IntersectionObserverEntry[],
          {} as IntersectionObserver,
        ),
      );
      await waitFor(() => expect(calls.at(-1)?.enabled).toBe(true));
      vi.unstubAllGlobals();
    });
  });
});
