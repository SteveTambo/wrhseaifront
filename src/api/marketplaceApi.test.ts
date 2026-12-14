import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
}));

vi.mock("../makeRequest", () => ({
  makeRequest: { get: mocks.get },
}));

import {
  fetchAreas,
  fetchMarketplaceInsights,
  fetchProduct,
  fetchProducts,
  fetchStore,
  fetchStores,
  searchProducts,
} from "./marketplaceApi";

beforeEach(() => vi.clearAllMocks());

describe("marketplaceApi response contracts", () => {
  it("validates areas and preserves backend fields", async () => {
    mocks.get.mockResolvedValue({
      data: {
        data: [
          { id: 1, slug: "fashion", name: "Fashion", futureField: true },
          { id: 2, slug: "beauty", name: "Beauty" },
          { id: 3, slug: "food", name: "Food" },
        ],
      },
    });

    await expect(fetchAreas()).resolves.toEqual([
      expect.objectContaining({ slug: "fashion", futureField: true }),
      expect.objectContaining({ slug: "beauty", name: "Beauty" }),
      expect.objectContaining({ slug: "food", name: "Food" }),
    ]);
  });

  it("validates stores and passes country filters", async () => {
    mocks.get.mockResolvedValue({
      data: { data: [{ id: 2, tenantSlug: "shop", name: "Shop" }] },
    });

    await fetchStores({ areaSlug: "fashion", buyerCountry: "KE" });
    expect(mocks.get).toHaveBeenCalledWith("/stores", {
      params: { areaSlug: "fashion", buyerCountry: "KE" },
    });
  });

  it("rejects malformed product responses", async () => {
    mocks.get.mockResolvedValue({
      data: { data: [{ id: 3, title: "Missing price" }] },
    });

    await expect(fetchProducts()).rejects.toThrow();
  });

  it("accepts decimal strings returned by Postgres-backed API fields", async () => {
    mocks.get.mockResolvedValue({
      data: {
        data: [{ id: 3, title: "Product", price: "12.50", quantity: "4" }],
      },
    });
    await expect(fetchProducts()).resolves.toEqual([
      expect.objectContaining({ price: 12.5, quantity: 4 }),
    ]);
  });

  it("validates the privacy-limited marketplace insights response", async () => {
    mocks.get.mockResolvedValue({
      data: {
        data: {
          areas: [
            {
              name: "Nairobi",
              leaderboard: ["Alpha Market"],
              marketShare: [{ name: "Alpha Market", band: "LEADER" }],
            },
          ],
        },
      },
    });
    const controller = new AbortController();

    await expect(
      fetchMarketplaceInsights({ signal: controller.signal }),
    ).resolves.toEqual({
      areas: [
        {
          name: "Nairobi",
          leaderboard: ["Alpha Market"],
          marketShare: [{ name: "Alpha Market", band: "LEADER" }],
        },
      ],
    });
    expect(mocks.get).toHaveBeenCalledWith("/analytics/marketplace-insights", {
      signal: controller.signal,
    });
  });

  it("supports nullable store responses and validates product details", async () => {
    mocks.get
      .mockResolvedValueOnce({ data: { data: null } })
      .mockResolvedValueOnce({
        data: { data: { id: 3, title: "Product", price: 12.5 } },
      });

    await expect(fetchStore("shop")).resolves.toBeNull();
    await expect(fetchProduct(3)).resolves.toEqual(
      expect.objectContaining({ title: "Product", price: 12.5 }),
    );
  });

  it("searches products with a limit and keeps a missing price null, not free", async () => {
    mocks.get.mockResolvedValue({
      data: {
        data: [
          {
            id: 1,
            title: "Red Bandana",
            price: "12.00",
            img: "https://img.test/1.jpg",
          },
          { id: 2, title: null, price: null, img: null },
        ],
      },
    });
    const controller = new AbortController();

    await expect(
      searchProducts("bandana", { signal: controller.signal }),
    ).resolves.toEqual([
      { id: 1, title: "Red Bandana", price: 12, img: "https://img.test/1.jpg" },
      { id: 2, title: null, price: null, img: null },
    ]);
    expect(mocks.get).toHaveBeenCalledWith("/products/search", {
      params: { q: "bandana", limit: 8 },
      signal: controller.signal,
    });
  });

  it("rejects malformed search results", async () => {
    mocks.get.mockResolvedValue({ data: { data: [{ title: "No id" }] } });
    await expect(searchProducts("x")).rejects.toThrow();
  });

  it("passes the buyer's country so local stores elsewhere are left out", async () => {
    mocks.get.mockResolvedValue({ data: { data: [] } });
    await searchProducts("bandana", { buyerCountry: "UG", limit: 5 });
    expect(mocks.get).toHaveBeenCalledWith("/products/search", {
      params: { q: "bandana", limit: 5, buyerCountry: "UG" },
      signal: undefined,
    });
  });
});
