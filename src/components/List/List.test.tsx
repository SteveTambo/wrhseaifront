import React from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { renderWithQueryClient } from "../../test/renderWithQueryClient";

const mocks = vi.hoisted(() => ({ fetchProducts: vi.fn() }));

vi.mock("../../api/marketplaceApi", () => ({
  fetchProducts: (...args: unknown[]) => mocks.fetchProducts(...args),
  parseProducts: (value: unknown) => value,
}));
vi.mock("../Card/Card", () => ({
  default: ({ item }: { item: { title: string } }) => <p>{item.title}</p>,
}));
vi.mock("../Card/CardSkeleton", () => ({
  default: () => <span data-testid="card-skeleton" />,
}));

import List from "./List";

describe("List price cap", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.fetchProducts.mockResolvedValue([]);
    window.__WRHSE_EARLY_STORE_PRODUCTS__ = undefined;
  });

  it("sends a cap of 0, which the slider labels 'Up to $0'", async () => {
    renderWithQueryClient(<List tenantSlug="acme" maxPrice={0} sort="asc" />);

    await waitFor(() =>
      expect(mocks.fetchProducts).toHaveBeenCalledWith(
        expect.objectContaining({ tenantSlug: "acme", maxPrice: 0 }),
      ),
    );
  });

  it("sends no cap when none is set", async () => {
    renderWithQueryClient(
      <List tenantSlug="acme" maxPrice={null} sort="asc" />,
    );

    await waitFor(() => expect(mocks.fetchProducts).toHaveBeenCalled());
    expect(mocks.fetchProducts.mock.calls[0][0]).not.toHaveProperty("maxPrice");
  });
});

describe("List while a filter changes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("keeps the store's current products, marked busy, until the new filter loads", async () => {
    let resolveFiltered: (products: unknown[]) => void = () => {};
    mocks.fetchProducts.mockImplementation(
      (params: { maxPrice: number | null }) =>
        params.maxPrice === 100
          ? new Promise((resolve) => {
              resolveFiltered = resolve;
            })
          : Promise.resolve([{ id: 1, title: "Hoodie" }]),
    );
    const { rerender, queryClient } = renderWithQueryClient(
      <List tenantSlug="acme" maxPrice={null} sort="asc" />,
    );
    await screen.findByText("Hoodie");

    rerender(
      <QueryClientProvider client={queryClient}>
        <List tenantSlug="acme" maxPrice={100} sort="asc" />
      </QueryClientProvider>,
    );

    await waitFor(() =>
      expect(document.querySelector(".list")).toHaveAttribute(
        "aria-busy",
        "true",
      ),
    );
    expect(screen.getByText("Hoodie")).toBeInTheDocument();
    expect(screen.queryByTestId("card-skeleton")).not.toBeInTheDocument();

    resolveFiltered([{ id: 2, title: "Cap" }]);
    expect(await screen.findByText("Cap")).toBeInTheDocument();
    expect(document.querySelector(".list")).toHaveAttribute(
      "aria-busy",
      "false",
    );
  });

  it("never shows another store's products while a new store loads", async () => {
    mocks.fetchProducts.mockImplementation((params) =>
      params.tenantSlug === "acme"
        ? Promise.resolve([{ id: 1, title: "Acme hoodie" }])
        : new Promise(() => {}),
    );
    const { rerender, queryClient } = renderWithQueryClient(
      <List tenantSlug="acme" maxPrice={null} sort="asc" />,
    );
    await screen.findByText("Acme hoodie");

    rerender(
      <QueryClientProvider client={queryClient}>
        <List tenantSlug="other" maxPrice={null} sort="asc" />
      </QueryClientProvider>,
    );

    await waitFor(() =>
      expect(screen.queryByText("Acme hoodie")).not.toBeInTheDocument(),
    );
    expect(screen.getAllByTestId("card-skeleton").length).toBeGreaterThan(0);
  });
});

describe("List loading and empty states", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("announces the initial load while skeletons are visible", () => {
    mocks.fetchProducts.mockImplementation(() => new Promise(() => {}));
    renderWithQueryClient(
      <List tenantSlug="acme" maxPrice={null} sort="asc" />,
    );

    expect(screen.getByRole("status")).toHaveTextContent("Loading products…");
    expect(document.querySelector(".list")).toHaveAttribute(
      "aria-busy",
      "true",
    );
    expect(screen.getAllByTestId("card-skeleton")).toHaveLength(6);
  });

  it("announces an empty catalog as a status", async () => {
    mocks.fetchProducts.mockResolvedValue([]);
    renderWithQueryClient(
      <List tenantSlug="acme" maxPrice={null} sort="asc" />,
    );

    expect(
      await screen.findByText("No products match those filters."),
    ).toHaveAttribute("role", "status");
  });
});

describe("cached product refresh feedback", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.__WRHSE_EARLY_STORE_PRODUCTS__ = undefined;
  });

  it("keeps cached products visible after a failed refresh and offers retry", async () => {
    mocks.fetchProducts
      .mockResolvedValueOnce([{ id: 1, title: "Cached hoodie" }])
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce([{ id: 1, title: "Current hoodie" }]);
    const { queryClient } = renderWithQueryClient(
      <List tenantSlug="acme" maxPrice={null} sort="asc" />,
    );

    expect(await screen.findByText("Cached hoodie")).toBeInTheDocument();
    await queryClient.invalidateQueries({
      queryKey: ["products", "infinite"],
    });

    expect(
      await screen.findByText(/product information couldn't be refreshed/i),
    ).toBeInTheDocument();
    expect(screen.getByText("Cached hoodie")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Current hoodie")).toBeInTheDocument();
    expect(
      screen.queryByText(/product information couldn't be refreshed/i),
    ).not.toBeInTheDocument();
  });
});

describe("early storefront catalog", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.__WRHSE_EARLY_STORE_PRODUCTS__ = undefined;
  });

  it("renders a validated prefetched first page while the catalog query revalidates", async () => {
    window.__WRHSE_EARLY_STORE_PRODUCTS__ = {
      tenantSlug: "acme",
      data: [{ id: 1, title: "Prefetched hoodie", price: "12" }],
      at: Date.now(),
    };
    mocks.fetchProducts.mockImplementation(() => new Promise(() => {}));

    renderWithQueryClient(
      <List tenantSlug="acme" maxPrice={null} sort="asc" />,
    );

    expect(await screen.findByText("Prefetched hoodie")).toBeInTheDocument();
    expect(mocks.fetchProducts).not.toHaveBeenCalled();
  });
});
