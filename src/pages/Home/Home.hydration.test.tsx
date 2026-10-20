// @vitest-environment jsdom
import { renderToString } from "react-dom/server";
import { hydrateRoot, type Root } from "react-dom/client";
import { act, type ReactElement } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { watchHydrationErrors } from "../../test/hydrationErrors";

const mocks = vi.hoisted(() => ({
  fetchProducts: vi.fn(),
  fetchAreas: vi.fn(),
  fetchCarouselSlides: vi.fn(),
}));

vi.mock("../../api/marketplaceApi", () => ({
  fetchProducts: (...args: unknown[]) => mocks.fetchProducts(...args),
  fetchAreas: (...args: unknown[]) => mocks.fetchAreas(...args),
}));
vi.mock("../../api/advertisingApi", () => ({
  fetchCarouselSlides: (...args: unknown[]) =>
    mocks.fetchCarouselSlides(...args),
}));

import Home from "./Home";

const page = (client: QueryClient): ReactElement => (
  <QueryClientProvider client={client}>
    <MemoryRouter>
      <Home />
    </MemoryRouter>
  </QueryClientProvider>
);
const newClient = () =>
  new QueryClient({ defaultOptions: { queries: { retry: false } } });

describe("Home hydration", () => {
  let root: Root | undefined;
  let container: HTMLDivElement;

  beforeEach(() => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    vi.clearAllMocks();
    localStorage.clear();
    mocks.fetchProducts.mockImplementation(() => new Promise(() => {}));
    mocks.fetchAreas.mockImplementation(() => new Promise(() => {}));
    mocks.fetchCarouselSlides.mockImplementation(() => new Promise(() => {}));
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    container = document.createElement("div");
    document.body.appendChild(container);
  });

  afterEach(async () => {
    await act(async () => root?.unmount());
    root = undefined;
    container.remove();
    localStorage.clear();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("keeps the server markup for a returning visitor whose browser remembers a country and a paid hero photo", async () => {
    // Server: nothing is remembered there.
    container.innerHTML = renderToString(page(newClient()));
    const home = container.querySelector(".home");
    const slider = container.querySelector(".slider");
    expect(slider).not.toBeNull();
    expect(container.querySelectorAll(".slider__ad")).toHaveLength(0);

    // Browser: both are in storage before React starts.
    localStorage.setItem(
      "wrhse_country",
      JSON.stringify({ country: "ke", at: Date.now() }),
    );
    localStorage.setItem(
      "wrhse_carousel",
      JSON.stringify({
        at: Date.now(),
        slides: [{ slot: 1, url: "https://example.test/ad.jpg", alt: "Ad" }],
      }),
    );

    const errors = watchHydrationErrors();
    const onRecoverableError = vi.fn();
    await act(async () => {
      root = hydrateRoot(container, page(newClient()), { onRecoverableError });
    });

    expect(onRecoverableError).not.toHaveBeenCalled();
    expect(errors.messages()).toEqual([]);
    expect(container.querySelector(".home")).toBe(home);
    expect(container.querySelector(".slider")).toBe(slider);
    // After hydration, before the first paint, the remembered photo is in.
    expect(container.querySelectorAll(".slider__ad")).toHaveLength(1);
  });
});
