// @vitest-environment jsdom
import { renderToString } from "react-dom/server";
import { hydrateRoot, type Root } from "react-dom/client";
import { act, type ReactElement } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { watchHydrationErrors } from "../../test/hydrationErrors";

const mocks = vi.hoisted(() => ({
  fetchAreas: vi.fn(),
  fetchCatalog: vi.fn(),
  fetchProducts: vi.fn(),
  fetchStores: vi.fn(),
}));

vi.mock("../../api/marketplaceApi", () => ({
  fetchAreas: (...args: unknown[]) => mocks.fetchAreas(...args),
  fetchCatalog: (...args: unknown[]) => mocks.fetchCatalog(...args),
  fetchProducts: (...args: unknown[]) => mocks.fetchProducts(...args),
  fetchStores: (...args: unknown[]) => mocks.fetchStores(...args),
}));

import Area from "./Area";

const page = (client: QueryClient, slug = "fashion"): ReactElement => (
  <QueryClientProvider client={client}>
    <MemoryRouter initialEntries={[`/area/${slug}`]}>
      <Routes>
        <Route path="/area/:slug" element={<Area />} />
      </Routes>
    </MemoryRouter>
  </QueryClientProvider>
);
const newClient = () =>
  new QueryClient({ defaultOptions: { queries: { retry: false } } });

describe("Area page hydration", () => {
  let root: Root | undefined;
  let container: HTMLDivElement;

  beforeEach(() => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    vi.clearAllMocks();
    localStorage.clear();
    for (const fetcher of Object.values(mocks)) {
      fetcher.mockImplementation(() => new Promise(() => {}));
    }
    container = document.createElement("div");
    document.body.appendChild(container);
  });

  afterEach(async () => {
    await act(async () => root?.unmount());
    root = undefined;
    container.remove();
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it("keeps the server markup for a returning visitor whose browser remembers a country", async () => {
    container.innerHTML = renderToString(page(newClient()));
    const areaPage = container.querySelector(".areaPage");
    expect(areaPage).not.toBeNull();
    const shelf = container.querySelector(".areaStores");

    localStorage.setItem(
      "wrhse_country",
      JSON.stringify({ country: "ke", at: Date.now() }),
    );

    const errors = watchHydrationErrors();
    const onRecoverableError = vi.fn();
    await act(async () => {
      root = hydrateRoot(container, page(newClient()), { onRecoverableError });
    });

    expect(onRecoverableError).not.toHaveBeenCalled();
    expect(errors.messages()).toEqual([]);
    expect(container.querySelector(".areaPage")).toBe(areaPage);
    expect(container.querySelector(".areaStores")).toBe(shelf);
    // Still the loading shelf and grid, nothing swapped in yet.
    expect(container.querySelectorAll(".areaStoreCard")).toHaveLength(4);
  });

  it("hydrates the early product image in the first area skeleton without a mismatch", async () => {
    container.innerHTML = renderToString(page(newClient()));
    const earlyImage = container.querySelector(
      "[data-early-area-product-image]",
    );
    expect(earlyImage).not.toBeNull();
    earlyImage?.setAttribute("src", "/img/hero-1-800.webp");
    earlyImage?.setAttribute("srcset", "/img/hero-1-800.webp 400w");
    earlyImage?.setAttribute("sizes", "195px");

    const errors = watchHydrationErrors();
    const onRecoverableError = vi.fn();
    await act(async () => {
      root = hydrateRoot(container, page(newClient()), { onRecoverableError });
    });

    expect(onRecoverableError).not.toHaveBeenCalled();
    expect(errors.messages()).toEqual([]);
    expect(
      container
        .querySelector("[data-early-area-product-image]")
        ?.getAttribute("src"),
    ).toBe("/img/hero-1-800.webp");
  });

  it("titles an area by its slug in words until the area list arrives", () => {
    container.innerHTML = renderToString(
      page(newClient(), "wholesale-and-supplies"),
    );

    expect(container.querySelector("h1")).toHaveTextContent(
      "wholesale and supplies",
    );
  });
});
