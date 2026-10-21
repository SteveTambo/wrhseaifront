import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import ProductPageView from "./ProductPageView";

const noop = vi.fn();

function renderView(overrides: Record<string, unknown> = {}) {
  const props = {
    loading: true,
    selectedImg: "",
    setSelectedImg: noop,
    isAuthenticated: false,
    isOwnProduct: false,
    setShowReportModal: noop,
    resolvedStore: { name: "Acme Market", tenantSlug: "acme" },
    shareToken: null,
    seating: null,
    hasActionBar: false,
    seatIds: [],
    setSeatIds: noop,
    actionBarRef: React.createRef<HTMLDivElement>(),
    decrementQty: noop,
    qty: 1,
    incrementQty: noop,
    maxQty: 1,
    handleAddToCart: noop,
    areaMetadataReady: true,
    areaMetadataFailed: false,
    retryAreas: noop,
    areasFetching: false,
    productUnavailable: false,
    cinemaCancelled: false,
    eventHasPassed: false,
    isSoldOut: false,
    cinemaSalesClosed: false,
    showReportModal: false,
    pendingCartProduct: null,
    setPendingCartProduct: noop,
    handleStartNewCart: noop,
    ...overrides,
  };
  render(
    <MemoryRouter>
      <ProductPageView {...props} />
    </MemoryRouter>,
  );
}

describe("ProductPageView back link", () => {
  it("links back to the public store", () => {
    renderView();
    expect(
      screen.getByRole("link", { name: "Back to Acme Market" }),
    ).toHaveAttribute("href", "/store/acme");
  });

  it("links back to the private store when opened from a share link", () => {
    renderView({ shareToken: "tok123" });
    expect(
      screen.getByRole("link", { name: "Back to Acme Market" }),
    ).toHaveAttribute("href", "/store/private/tok123");
  });

  it("shows no back link until the store is known", () => {
    renderView({ resolvedStore: null });
    expect(screen.queryByRole("link", { name: /Back to/ })).toBeNull();
  });
});
