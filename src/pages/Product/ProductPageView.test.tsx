import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import ProductPageView from "./ProductPageView";
import { ProductPurchaseControls } from "./ProductPageSections";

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

describe("Fashion product size checkout", () => {
  it("passes the selected default apparel size to the cart action", async () => {
    const handleAddToCart = vi.fn();
    render(
      <MemoryRouter>
        <ProductPurchaseControls
          seating={null}
          hasActionBar
          seatIds={[]}
          setSeatIds={noop}
          actionBarRef={React.createRef<HTMLDivElement>()}
          decrementQty={noop}
          qty={1}
          incrementQty={noop}
          maxQty={1}
          handleAddToCart={handleAddToCart}
          isFashionProduct
          areaMetadataReady
          areaMetadataFailed={false}
          retryAreas={noop}
          areasFetching={false}
          productUnavailable={false}
          cinemaCancelled={false}
          eventHasPassed={false}
          isSoldOut={false}
          cinemaSalesClosed={false}
          data={{
            id: "shirt-1",
            title: "WRHSE Shirt",
            price: 20,
            sizes: [],
          }}
        />
      </MemoryRouter>,
    );

    const size = screen.getByRole("combobox", { name: "Size" });
    await userEvent.selectOptions(size, "XXL");
    await userEvent.click(screen.getByRole("button", { name: "Add to cart" }));

    expect(handleAddToCart).toHaveBeenCalledWith("XXL", "XXL");
  });
});

describe("Required product options", () => {
  it("lets the add action report a missing sneaker size", async () => {
    const handleAddToCart = vi.fn();
    render(
      <MemoryRouter>
        <ProductPurchaseControls
          seating={null}
          hasActionBar
          seatIds={[]}
          setSeatIds={noop}
          actionBarRef={React.createRef<HTMLDivElement>()}
          decrementQty={noop}
          qty={1}
          incrementQty={noop}
          maxQty={1}
          handleAddToCart={handleAddToCart}
          isSneakerProduct
          areaMetadataReady
          areaMetadataFailed={false}
          retryAreas={noop}
          areasFetching={false}
          productUnavailable={false}
          cinemaCancelled={false}
          eventHasPassed={false}
          isSoldOut={false}
          cinemaSalesClosed={false}
          data={{
            id: "sneaker-1",
            title: "Sneakers",
            price: 20,
            sizes: ["EU 40"],
          }}
        />
      </MemoryRouter>,
    );

    const add = screen.getByRole("button", { name: "Add to cart" });
    expect(add).toBeEnabled();
    await userEvent.click(add);

    expect(handleAddToCart).toHaveBeenCalledWith("", undefined);
  });

  it("only offers sneaker sizes that still have stock", () => {
    render(
      <MemoryRouter>
        <ProductPurchaseControls
          seating={null}
          hasActionBar
          seatIds={[]}
          setSeatIds={noop}
          actionBarRef={React.createRef<HTMLDivElement>()}
          decrementQty={noop}
          qty={1}
          incrementQty={noop}
          maxQty={3}
          handleAddToCart={noop}
          isSneakerProduct
          areaMetadataReady
          areaMetadataFailed={false}
          retryAreas={noop}
          areasFetching={false}
          productUnavailable={false}
          cinemaCancelled={false}
          eventHasPassed={false}
          isSoldOut={false}
          cinemaSalesClosed={false}
          data={{
            id: "sneaker-1",
            title: "Sneakers",
            price: 20,
            sizes: ["EU 40", "EU 41"],
            sizeInventory: { "EU 40": 2, "EU 41": 0 },
          }}
        />
      </MemoryRouter>,
    );

    expect(screen.getByRole("option", { name: "40" })).toBeInTheDocument();
    expect(
      screen.queryByRole("option", { name: "41" }),
    ).not.toBeInTheDocument();
  });
});
