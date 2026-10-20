// @vitest-environment jsdom
import { renderToString } from "react-dom/server";
import { hydrateRoot, type Root } from "react-dom/client";
import { act, type ReactElement } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { watchHydrationErrors } from "../../test/hydrationErrors";

const mocks = vi.hoisted(() => ({ fetchProducts: vi.fn() }));

vi.mock("../../api/marketplaceApi", () => ({
  fetchProducts: (...args: unknown[]) => mocks.fetchProducts(...args),
  parseProducts: (value: unknown) => value,
}));
vi.mock("../Card/Card", () => ({
  default: ({ item }: { item: { title: string } }) => <p>{item.title}</p>,
}));

import List from "./List";

const page = (client: QueryClient): ReactElement => (
  <QueryClientProvider client={client}>
    <List tenantSlug="acme" maxPrice={null} sort="asc" />
  </QueryClientProvider>
);
const newClient = () =>
  new QueryClient({ defaultOptions: { queries: { retry: false } } });

describe("store product list hydration", () => {
  let root: Root | undefined;
  let container: HTMLDivElement;

  beforeEach(() => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    vi.clearAllMocks();
    mocks.fetchProducts.mockImplementation(() => new Promise(() => {}));
    container = document.createElement("div");
    document.body.appendChild(container);
  });

  afterEach(async () => {
    await act(async () => root?.unmount());
    root = undefined;
    container.remove();
    window.__WRHSE_EARLY_STORE_PRODUCTS__ = undefined;
    vi.restoreAllMocks();
  });

  async function hydrateWithEarlyCatalog() {
    window.__WRHSE_EARLY_STORE_PRODUCTS__ = undefined;
    container.innerHTML = renderToString(page(newClient()));
    const list = container.querySelector(".list");
    expect(list).not.toBeNull();

    // public/early-catalog.js can answer before the store route hydrates.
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
    return { list, errors, onRecoverableError };
  }

  it("hydrates the server skeletons without a mismatch when the early catalog has already arrived", async () => {
    const { list, errors, onRecoverableError } =
      await hydrateWithEarlyCatalog();

    expect(onRecoverableError).not.toHaveBeenCalled();
    expect(errors.messages()).toEqual([]);
    expect(container.querySelector(".list")).toBe(list);
  });

  it("then shows the early catalog with no request for it", async () => {
    await hydrateWithEarlyCatalog();

    expect(container).toHaveTextContent("Prefetched hoodie");
    expect(mocks.fetchProducts).not.toHaveBeenCalled();
  });
});
