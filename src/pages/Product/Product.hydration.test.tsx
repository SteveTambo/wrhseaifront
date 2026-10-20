// @vitest-environment jsdom
import { renderToString } from "react-dom/server";
import { hydrateRoot, type Root } from "react-dom/client";
import { act, type ReactElement } from "react";
import { Provider } from "react-redux";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { watchHydrationErrors } from "../../test/hydrationErrors";

const mocks = vi.hoisted(() => ({
  fetchAreas: vi.fn(),
  fetchPrivateStore: vi.fn(),
  fetchProduct: vi.fn(),
  fetchProducts: vi.fn(),
  fetchStore: vi.fn(),
}));

vi.mock("../../api/marketplaceApi", () => ({
  fetchAreas: (...args: unknown[]) => mocks.fetchAreas(...args),
  fetchPrivateStore: (...args: unknown[]) => mocks.fetchPrivateStore(...args),
  fetchProduct: (...args: unknown[]) => mocks.fetchProduct(...args),
  fetchProducts: (...args: unknown[]) => mocks.fetchProducts(...args),
  fetchStore: (...args: unknown[]) => mocks.fetchStore(...args),
}));
vi.mock("../../api/productReviewsApi", () => ({
  fetchProductReviews: vi.fn(() => new Promise(() => {})),
  fetchMyProductReview: vi.fn(() => new Promise(() => {})),
  saveProductReview: vi.fn(),
}));
vi.mock("../../api/storeProfileApi", () => ({
  fetchMyStoreProfile: vi.fn(() => new Promise(() => {})),
}));

import Product from "./Product";
import { createAppStore } from "../../redux/store";

const product = {
  id: 7,
  title: "Prefetched hoodie",
  price: 12,
  quantity: 5,
  img: "https://example.test/hoodie.jpg",
  description: "Warm.",
  tenantSlug: "acme",
};

function page(queryClient: QueryClient): ReactElement {
  return (
    <Provider store={createAppStore()}>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={["/product/7"]}>
          <Routes>
            <Route path="/product/:id" element={<Product />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </Provider>
  );
}

const newClient = () =>
  new QueryClient({ defaultOptions: { queries: { retry: false } } });

describe("Product page hydration", () => {
  let root: Root | undefined;
  let container: HTMLDivElement;

  beforeEach(() => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    vi.clearAllMocks();
    mocks.fetchAreas.mockResolvedValue([]);
    mocks.fetchStore.mockResolvedValue({ name: "Acme", tenantSlug: "acme" });
    mocks.fetchProduct.mockImplementation(() => new Promise(() => {}));
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        disconnect() {}
        unobserve() {}
      },
    );
    container = document.createElement("div");
    document.body.appendChild(container);
  });

  afterEach(async () => {
    await act(async () => root?.unmount());
    root = undefined;
    container.remove();
    window.__WRHSE_EARLY_PRODUCT__ = undefined;
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  async function hydrate() {
    window.__WRHSE_EARLY_PRODUCT__ = undefined;
    container.innerHTML = renderToString(page(newClient()));
    const skeleton = container.querySelector(".product");
    expect(skeleton).not.toBeNull();

    // The early request (public/early-catalog.js) can land before this lazy
    // route chunk finishes loading, so the data is already there at hydration.
    window.__WRHSE_EARLY_PRODUCT__ = {
      id: "7",
      data: product,
      at: Date.now(),
    };
    const errors = watchHydrationErrors();
    const onRecoverableError = vi.fn();
    await act(async () => {
      root = hydrateRoot(container, page(newClient()), { onRecoverableError });
    });
    return { skeleton, errors, onRecoverableError };
  }

  it("hydrates the server skeleton without a mismatch when the early product has already arrived", async () => {
    const { skeleton, errors, onRecoverableError } = await hydrate();

    expect(onRecoverableError).not.toHaveBeenCalled();
    expect(errors.messages()).toEqual([]);
    expect(container.querySelector(".product")).toBe(skeleton);
  });

  it("then shows the early product with no request for it", async () => {
    await hydrate();

    expect(container.querySelector("h1")).toHaveTextContent(
      "Prefetched hoodie",
    );
    expect(mocks.fetchProduct).not.toHaveBeenCalled();
  });
});
