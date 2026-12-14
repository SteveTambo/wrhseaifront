import React from "react";
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import ProductFormFields from "./ProductFormFields";
import type { ProductDraft } from "./useProductDraft";

const storeAreas = [
  { id: 1, slug: "fashion", name: "Fashion" },
  { id: 2, slug: "events", name: "Events" },
  { id: 3, slug: "sneakers", name: "Sneakers" },
];
const form: ProductDraft = {
  title: "Hoodie",
  description: "",
  price: "10",
  discountPercent: 0,
  quantity: "3",
  acceptedPaymentMethods: ["USDC"],
  type: "normal",
  eventStage: "upcoming",
  eventDate: "",
  musicLink: "",
  locationLink: "",
  vendor: "",
  isNew: false,
  isConsignment: false,
  supplierWallet: "",
  categoryIds: [],
  subCategoryIds: [],
  sizes: [],
  sizeInventory: null,
  legacySizeInventoryQuantity: null,
  areaId: "",
};

const renderEdit = (wasEventListing: boolean) =>
  render(
    <ProductFormFields
      isEditMode
      storeLookupFailed={false}
      form={form}
      setField={() => () => {}}
      toggleId={() => () => {}}
      setChecked={() => () => {}}
      isEventListing={wasEventListing}
      wasEventListing={wasEventListing}
      isPublicStore
      categories={[]}
      subCategories={[]}
      storeAreas={storeAreas}
    />,
  );

describe("ProductFormFields store area while editing", () => {
  it("lets an uncategorised product choose any non-event area", () => {
    renderEdit(false);
    expect(screen.getByRole("option", { name: "Fashion" })).toBeEnabled();
    expect(screen.getByRole("option", { name: "Events" })).toBeDisabled();
    expect(screen.queryByLabelText(/location link/i)).not.toBeInTheDocument();
  });

  it("keeps an event listing in the Events area", () => {
    renderEdit(true);
    expect(screen.getByRole("option", { name: "Fashion" })).toBeDisabled();
    expect(screen.getByRole("option", { name: "Events" })).toBeEnabled();
    expect(screen.getByLabelText(/location link/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/music link/i)).toBeInTheDocument();
  });

  it("shows description, categories, and sub-categories while editing", () => {
    render(
      <ProductFormFields
        isEditMode
        storeLookupFailed={false}
        form={{ ...form, description: "Current details" }}
        setField={() => () => {}}
        toggleId={() => () => {}}
        setChecked={() => () => {}}
        isEventListing={false}
        wasEventListing={false}
        isPublicStore
        categories={[{ id: 4, title: "Accessories", areaId: 1 }]}
        subCategories={[{ id: 5, title: "Chains", categoryId: 4 }]}
        storeAreas={storeAreas}
      />,
    );

    expect(screen.getByLabelText("Description")).toHaveValue("Current details");
    expect(
      screen.getByRole("checkbox", { name: "Accessories" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("checkbox", { name: "Chains" }),
    ).toBeInTheDocument();
  });

  it("shows the S to XXL size options for Fashion listings", () => {
    render(
      <ProductFormFields
        isEditMode
        isFashionListing
        storeLookupFailed={false}
        form={{ ...form, categoryIds: ["4"] }}
        setField={() => () => {}}
        toggleId={() => () => {}}
        setChecked={() => () => {}}
        isEventListing={false}
        wasEventListing={false}
        isPublicStore
        categories={[{ id: 4, title: "Tops", areaId: 1 }]}
        subCategories={[]}
        storeAreas={storeAreas}
      />,
    );

    expect(screen.getByText("Available letter sizes")).toBeInTheDocument();
    for (const size of ["XS", "S", "M", "L", "XL", "2XL", "3XL"])
      expect(screen.getByRole("checkbox", { name: size })).toBeInTheDocument();
  });

  it("shows canonical EU shoe sizes for Sneakers listings", () => {
    render(
      <ProductFormFields
        isEditMode
        isSneakerListing
        storeLookupFailed={false}
        form={{ ...form, categoryIds: ["6"] }}
        setField={() => () => {}}
        toggleId={() => () => {}}
        setChecked={() => () => {}}
        isEventListing={false}
        wasEventListing={false}
        isPublicStore
        categories={[{ id: 6, title: "Sneakers", areaId: 3 }]}
        subCategories={[]}
        storeAreas={storeAreas}
      />,
    );

    expect(screen.getByText("Available shoe sizes (EU)")).toBeInTheDocument();
    expect(
      screen.queryByRole("combobox", { name: "Shoe sizing system" }),
    ).not.toBeInTheDocument();
    for (const size of ["35", "40", "48"])
      expect(screen.getByRole("checkbox", { name: size })).toBeInTheDocument();
    expect(
      screen.queryByRole("checkbox", { name: "S" }),
    ).not.toBeInTheDocument();
  });

  it("renders a zero-default percentage discount slider when editing", () => {
    renderEdit(false);
    expect(screen.getByRole("slider", { name: "Discount" })).toHaveValue("0");
    expect(screen.getByText("0% off")).toBeInTheDocument();
  });
});
