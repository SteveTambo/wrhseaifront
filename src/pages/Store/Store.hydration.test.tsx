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
  fetchStore: vi.fn(),
  fetchPrivateStore: vi.fn(),
  fetchCatalog: vi.fn(),
  fetchProducts: vi.fn(),
}));

vi.mock("../../api/marketplaceApi", () => ({
  fetchStore: (...args: unknown[]) => mocks.fetchStore(...args),
  fetchPrivateStore: (...args: unknown[]) => mocks.fetchPrivateStore(...args),
  fetchCatalog: (...args: unknown[]) => mocks.fetchCatalog(...args),
  fetchProducts: (...args: unknown[]) => mocks.fetchProducts(...args),
  parseProducts: (value: unknown) => value,
}));
vi.mock("../../api/storeProfileApi", () => ({
  fetchMyStoreProfile: vi.fn(() => new Promise(() => {})),
}));

import Store from "./Store";
import { createAppStore } from "../../redux/store";

const page = (client: QueryClient): ReactElement => (
  <Provider store={createAppStore()}>
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/store/acme"]}>
        <Routes>
          <Route path="/store/:tenantSlug" element={<Store />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  </Provider>
);
const newClient = () =>
  new QueryClient({ defaultOptions: { queries: { retry: false } } });

describe("Store page hydration", () => {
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
    window.__WRHSE_EARLY_STORE_PRODUCTS__ = undefined;
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it("keeps the server markup when a country is remembered and the early catalog has arrived", async () => {
    container.innerHTML = renderToString(page(newClient()));
    const storePage = container.querySelector(".storePage");
    expect(storePage).not.toBeNull();
    const serverMarkup = container.innerHTML;

    localStorage.setItem(
      "wrhse_country",
      JSON.stringify({ country: "ke", at: Date.now() }),
    );
    window.__WRHSE_EARLY_STORE_PRODUCTS__ = {
      tenantSlug: "acme",
      data: [{ id: 1, title: "Prefetched hoodie", price: "12" }],
      at: Date.now(),
    };

    const errors = watchHydrationErrors();
    const onRecoverableError = vi.fn();
    await act(async () => {
      root = hydrateRoot(container, page(newClient()), { onRecoverableError });
    });

    expect(onRecoverableError).not.toHaveBeenCalled();
    expect(errors.messages()).toEqual([]);
    expect(container.querySelector(".storePage")).toBe(storePage);
    expect(container.innerHTML).not.toBe(serverMarkup);
    expect(container).toHaveTextContent("Prefetched hoodie");
  });
});
