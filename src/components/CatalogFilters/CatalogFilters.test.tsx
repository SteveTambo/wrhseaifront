import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import CatalogFilters, { PRICE_COMMIT_DELAY_MS } from "./CatalogFilters";

const renderFilters = (
  props: Partial<Parameters<typeof CatalogFilters>[0]> = {},
) => {
  const setMaxPrice = vi.fn();
  const view = render(
    <CatalogFilters
      subCategories={[]}
      selectedSubCats={[]}
      setSelectedSubCats={vi.fn()}
      maxPrice={null}
      setMaxPrice={setMaxPrice}
      sort="asc"
      setSort={vi.fn()}
      {...props}
    />,
  );
  return { ...view, setMaxPrice };
};

describe("CatalogFilters price slider", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("shows area categories above sub-categories and updates the selected category", () => {
    const setActiveCategoryId = vi.fn();
    renderFilters({
      categories: [
        { id: 7, title: "Airdrop Campaigns" },
        { id: 8, title: "Fashion" },
      ],
      activeCategoryId: 7,
      setActiveCategoryId,
      subCategories: [{ id: 3, title: "Limited editions" }],
    });

    const categoriesHeading = screen.getByRole("heading", {
      name: "Categories",
    });
    const subCategoriesHeading = screen.getByRole("heading", {
      name: "Sub-categories",
    });
    expect(
      categoriesHeading.compareDocumentPosition(subCategoriesHeading) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(screen.getByLabelText("Airdrop Campaigns")).toBeChecked();

    fireEvent.click(screen.getByLabelText("Fashion"));
    expect(setActiveCategoryId).toHaveBeenCalledWith(8);
    fireEvent.click(screen.getByLabelText("All"));
    expect(setActiveCategoryId).toHaveBeenCalledWith(null);
  });

  it("updates the label at once but commits the price only once dragging rests", () => {
    const { setMaxPrice } = renderFilters();
    const slider = screen.getByRole("slider", { name: "Maximum price" });

    fireEvent.change(slider, { target: { value: "500" } });
    fireEvent.change(slider, { target: { value: "300" } });
    fireEvent.change(slider, { target: { value: "200" } });

    expect(screen.getByText("Up to $200 USDC")).toBeInTheDocument();
    expect(setMaxPrice).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(PRICE_COMMIT_DELAY_MS);
    });

    expect(setMaxPrice).toHaveBeenCalledTimes(1);
    expect(setMaxPrice).toHaveBeenCalledWith(200);
  });

  it("follows a price reset from the page", () => {
    const { rerender, setMaxPrice } = renderFilters({ maxPrice: 200 });
    expect(screen.getByText("Up to $200 USDC")).toBeInTheDocument();

    rerender(
      <CatalogFilters
        subCategories={[]}
        selectedSubCats={[]}
        setSelectedSubCats={vi.fn()}
        maxPrice={null}
        setMaxPrice={setMaxPrice}
        sort="asc"
        setSort={vi.fn()}
      />,
    );

    expect(screen.getByText("Any price")).toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(PRICE_COMMIT_DELAY_MS);
    });
    expect(setMaxPrice).not.toHaveBeenCalled();
  });
});
