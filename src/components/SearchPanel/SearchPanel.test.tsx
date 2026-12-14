import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ searchProducts: vi.fn() }));
vi.mock("../../api/marketplaceApi", () => ({
  searchProducts: mocks.searchProducts,
}));
vi.mock("../../hooks/useBackButton", () => ({ default: vi.fn() }));
vi.mock("../../lib/detectCountry", () => ({
  detectCountry: vi.fn(async () => "ke"),
}));

import SearchPanel from "./SearchPanel";

const RESULTS = [
  { id: 101, title: "Red Bandana", price: 12, img: "https://img.test/1.jpg" },
  { id: 102, title: "Paisley Bandana", price: 14.5, img: null },
];

const AREAS = [
  { id: 1, slug: "fashion", name: "Fashion" },
  { id: 2, slug: "beauty", name: "Beauty" },
];

function renderPanel(
  onClose = vi.fn(),
  areas: typeof AREAS = AREAS,
  areasLoading = false,
) {
  render(
    <MemoryRouter initialEntries={["/"]}>
      <Routes>
        <Route
          path="/"
          element={
            <SearchPanel
              open
              onClose={onClose}
              areas={areas}
              areasLoading={areasLoading}
            />
          }
        />
        <Route path="/product/:id" element={<p>Product page</p>} />
      </Routes>
    </MemoryRouter>,
  );
  return onClose;
}

const type = (text: string) =>
  fireEvent.change(screen.getByRole("searchbox", { name: "Search products" }), {
    target: { value: text },
  });

// Lets the 250 ms debounce elapse and the search promise settle.
const settle = () =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(300);
  });

beforeEach(() => {
  vi.useFakeTimers();
  mocks.searchProducts.mockReset();
  document.body.style.overflow = "";
});

afterEach(() => {
  vi.useRealTimers();
});

describe("SearchPanel", () => {
  it("focuses the search box and locks page scroll while open", () => {
    renderPanel();
    expect(
      screen.getByRole("searchbox", { name: "Search products" }),
    ).toHaveFocus();
    expect(document.body.style.overflow).toBe("hidden");
  });

  it("waits for a pause in typing, then lists matching products", async () => {
    mocks.searchProducts.mockResolvedValue(RESULTS);
    renderPanel();

    type("ban");
    type("bandana");
    expect(mocks.searchProducts).not.toHaveBeenCalled();
    await settle();

    expect(mocks.searchProducts).toHaveBeenCalledTimes(1);
    // The buyer's country, so local stores elsewhere stay hidden.
    expect(mocks.searchProducts).toHaveBeenCalledWith("bandana", {
      signal: expect.any(AbortSignal),
      buyerCountry: "KE",
    });
    expect(screen.getByRole("link", { name: /Red Bandana/ })).toHaveAttribute(
      "href",
      "/product/101",
    );
    expect(screen.getByText("14.50 USDC")).toBeInTheDocument();
  });

  it("doesn't search a single character", async () => {
    renderPanel();
    type("b");
    await settle();
    expect(mocks.searchProducts).not.toHaveBeenCalled();
  });

  it("says so when nothing matches", async () => {
    mocks.searchProducts.mockResolvedValue([]);
    renderPanel();
    type("zebra");
    await settle();
    expect(screen.getByText("No products match “zebra”.")).toBeInTheDocument();
  });

  it("shows a message when search fails", async () => {
    mocks.searchProducts.mockRejectedValue(new Error("offline"));
    renderPanel();
    type("bandana");
    await settle();
    expect(
      screen.getByText("Search isn't available right now. Try again shortly."),
    ).toBeInTheDocument();
  });

  it("aborts the previous search when the query changes", async () => {
    mocks.searchProducts.mockReturnValue(new Promise(() => {}));
    renderPanel();
    type("band");
    await settle();
    const firstSignal = mocks.searchProducts.mock.calls[0][1].signal;

    type("bandana");
    expect(firstSignal.aborted).toBe(true);
  });

  it("ignores a previous search that resolves after its query was replaced", async () => {
    let resolvePrevious!: (results: typeof RESULTS) => void;
    mocks.searchProducts
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolvePrevious = resolve;
          }),
      )
      .mockResolvedValueOnce([]);
    renderPanel();

    type("old query");
    await settle();
    type("new query");
    await settle();
    await act(async () => {
      resolvePrevious(RESULTS);
    });

    expect(screen.queryByText("Red Bandana")).toBeNull();
    expect(
      screen.getByText("No products match “new query”."),
    ).toBeInTheDocument();
  });

  it("opens the best match on Enter and closes", async () => {
    mocks.searchProducts.mockResolvedValue(RESULTS);
    const onClose = renderPanel();
    type("bandana");
    await settle();

    fireEvent.submit(screen.getByRole("search"));

    expect(screen.getByText("Product page")).toBeInTheDocument();
    expect(onClose).toHaveBeenCalled();
  });

  it("closes from the X button and on Escape", () => {
    const onClose = renderPanel();
    fireEvent.click(screen.getByRole("button", { name: "Close search" }));
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("closes when a result is chosen", async () => {
    mocks.searchProducts.mockResolvedValue(RESULTS);
    const onClose = renderPanel();
    type("bandana");
    await settle();
    fireEvent.click(screen.getByRole("link", { name: /Paisley Bandana/ }));
    expect(onClose).toHaveBeenCalled();
  });
  it("offers the areas as links before anything is typed", () => {
    const onClose = renderPanel();
    expect(screen.getByRole("link", { name: "Fashion" })).toHaveAttribute(
      "href",
      "/area/fashion",
    );
    fireEvent.click(screen.getByRole("link", { name: "Beauty" }));
    expect(onClose).toHaveBeenCalled();
  });

  it("shows loading feedback while shop areas are being fetched", () => {
    renderPanel(vi.fn(), [], true);

    const loadingStatus = screen.getByRole("status");
    expect(loadingStatus).toHaveAttribute("aria-busy", "true");
    expect(loadingStatus).toHaveTextContent("Loading shop areas…");
    expect(
      loadingStatus.querySelectorAll(".searchPanelAreaSkeletonChip"),
    ).toHaveLength(4);
  });

  it("clears the query with the clear button and brings the areas back", () => {
    renderPanel();
    const box = screen.getByRole("searchbox", { name: "Search products" });
    fireEvent.change(box, { target: { value: "ban" } });
    expect(screen.queryByRole("link", { name: "Fashion" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Clear search" }));
    expect(box).toHaveValue("");
    expect(screen.getByRole("link", { name: "Fashion" })).toBeInTheDocument();
  });
});
