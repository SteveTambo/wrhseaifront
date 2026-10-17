// @ts-nocheck
import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const mocks = vi.hoisted(() => ({
  fetchAreas: vi.fn(),
  fetchStores: vi.fn(),
  fetchCatalog: vi.fn(),
  fetchProducts: vi.fn(),
  detectCountry: vi.fn(),
  useDocumentMeta: vi.fn(),
}));

vi.mock("../../api/marketplaceApi", () => ({
  fetchAreas: (...args) => mocks.fetchAreas(...args),
  fetchStores: (...args) => mocks.fetchStores(...args),
  fetchCatalog: (...args) => mocks.fetchCatalog(...args),
  fetchProducts: (...args) => mocks.fetchProducts(...args),
}));

vi.mock("../../lib/detectCountry", () => ({
  cachedCountry: () => undefined,
  detectCountry: (...args) => mocks.detectCountry(...args),
}));

vi.mock("../../hooks/useDocumentMeta", () => ({
  default: (...args) => mocks.useDocumentMeta(...args),
}));

vi.mock("../../components/Card/Card", () => ({
  default: ({ item }) => <div data-testid="card">{item?.title}</div>,
}));

vi.mock("../../components/CategoryCarousel/CategoryCarousel", () => ({
  default: ({ categories, onSelect }) => (
    <div data-testid="categories">
      {categories?.map((c) => (
        <button key={c.id} type="button" onClick={() => onSelect(c.id)}>
          {c.title}
        </button>
      ))}
    </div>
  ),
}));

vi.mock("../../components/CatalogFilters/CatalogFilters", () => ({
  default: () => <div data-testid="filters" />,
}));

import Area from "./Area";

const renderArea = (slug = "westlands") => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[`/area/${slug}`]}>
        <Routes>
          <Route path="/area/:slug" element={<Area />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
};

describe("Area", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.detectCountry.mockResolvedValue("ke");
    mocks.fetchAreas.mockResolvedValue([
      { id: 1, slug: "westlands", name: "Westlands" },
    ]);
    mocks.fetchStores.mockResolvedValue([]);
    mocks.fetchCatalog.mockImplementation((path) =>
      Promise.resolve(
        path === "/categories"
          ? [{ id: 1, title: "Food" }]
          : [{ id: "s1", title: "Tickets" }],
      ),
    );
    mocks.fetchProducts.mockResolvedValue([
      { id: 1, title: "Nyama choma", price: 12 },
    ]);
  });

  it("scopes categories, sub-categories and products to the area through the API layer", async () => {
    renderArea();

    expect(await screen.findByText("Nyama choma")).toBeInTheDocument();

    expect(mocks.fetchCatalog).toHaveBeenCalledWith("/categories", {
      areaSlug: "westlands",
      sort: "title:asc",
    });
    expect(mocks.fetchCatalog).toHaveBeenCalledWith("/sub-categories", {
      areaSlug: "westlands",
      sort: "title:asc",
    });
    expect(mocks.fetchProducts).toHaveBeenCalledWith(
      expect.objectContaining({
        areaSlug: "westlands",
        buyerCountry: "KE",
        sort: "price:asc",
      }),
    );
    await waitFor(() =>
      expect(screen.getByTestId("categories")).toHaveTextContent("Food"),
    );
  });

  it("uses the graffiti font fallback with multi-part store initials", async () => {
    mocks.fetchStores.mockResolvedValue([
      { id: "gl", tenantSlug: "glow-lab", name: "Glow Lab Nairobi" },
      { id: "vc", tenantSlug: "velvet-co", name: "Velvet & Co Skincare" },
    ]);

    renderArea();

    const glowLab = await screen.findByText("GL", {
      selector: ".areaStoreCardPlaceholder",
    });
    const velvet = screen.getByText("V&C", {
      selector: ".areaStoreCardPlaceholder",
    });

    expect(glowLab.closest(".areaStoreCard")).toHaveClass(
      "areaStoreCard--no-logo",
    );
    expect(velvet.closest(".areaStoreCard")).toHaveClass(
      "areaStoreCard--no-logo",
    );
  });

  it("shows repeated category titles once and filters across every matching store category", async () => {
    mocks.fetchCatalog.mockImplementation((path) =>
      Promise.resolve(
        path === "/categories"
          ? [
              { id: 11, title: "Bracelets" },
              { id: 22, title: " bracelets " },
              { id: 33, title: "Earrings" },
              { id: 44, title: "Bracelets" },
            ]
          : [],
      ),
    );
    const user = userEvent.setup();
    renderArea();

    const bracelets = await screen.findAllByRole("button", {
      name: "Bracelets",
    });
    expect(bracelets).toHaveLength(1);
    expect(screen.getAllByRole("button", { name: "Earrings" })).toHaveLength(1);

    await user.click(bracelets[0]);
    await waitFor(() =>
      expect(mocks.fetchProducts).toHaveBeenLastCalledWith(
        expect.objectContaining({
          areaSlug: "westlands",
          categoryIds: "11,22,44",
        }),
      ),
    );
  });

  it.each([
    ["beauty", "Beauty"],
    ["food", "Food"],
  ])("loads the %s shop area by its slug", async (slug, name) => {
    mocks.fetchAreas.mockResolvedValue([{ id: 9, slug, name }]);
    renderArea(slug);

    expect(
      await screen.findByRole("heading", { level: 1, name }),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(mocks.fetchProducts).toHaveBeenCalledWith(
        expect.objectContaining({ areaSlug: slug, buyerCountry: "KE" }),
      ),
    );
    expect(mocks.fetchStores).toHaveBeenCalledWith({
      areaSlug: slug,
      buyerCountry: "KE",
    });
    expect(mocks.fetchCatalog).toHaveBeenCalledWith("/categories", {
      areaSlug: slug,
      sort: "title:asc",
    });
  });

  it("waits for country detection before fetching products", async () => {
    let resolveCountry;
    mocks.detectCountry.mockReturnValue(
      new Promise((resolve) => {
        resolveCountry = resolve;
      }),
    );
    renderArea();

    await waitFor(() => expect(mocks.fetchAreas).toHaveBeenCalled());
    expect(mocks.fetchProducts).not.toHaveBeenCalled();
    expect(mocks.fetchStores).not.toHaveBeenCalled();

    resolveCountry("ke");
    await waitFor(() => expect(mocks.fetchProducts).toHaveBeenCalled());
  });
});
