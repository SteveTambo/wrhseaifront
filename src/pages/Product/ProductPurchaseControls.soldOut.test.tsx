import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ProductPurchaseControls } from "./ProductPageSections";

const noop = vi.fn();

const renderControls = (data: Record<string, unknown>) =>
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
        data={{ id: "s", title: "Sneaker", price: 50, ...data }}
      />
    </MemoryRouter>,
  );

describe("Sneaker purchase controls", () => {
  it("disables Add to cart when every listed size is out of stock", () => {
    renderControls({
      sizes: ["EU 40", "EU 41"],
      sizeInventory: { "EU 40": 0, "EU 41": 0 },
    });
    expect(screen.getByRole("button", { name: "Add to cart" })).toBeDisabled();
  });

  it("keeps Add to cart enabled while any size has stock", () => {
    renderControls({
      sizes: ["EU 40", "EU 41"],
      sizeInventory: { "EU 40": 0, "EU 41": 2 },
    });
    expect(screen.getByRole("button", { name: "Add to cart" })).toBeEnabled();
  });
});
