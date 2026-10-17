import React from "react";
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import ProductFormFields from "./ProductFormFields";

const storeAreas = [
  { id: 1, slug: "fashion", name: "Fashion" },
  { id: 2, slug: "events", name: "Events" },
];
const form = {
  title: "Hoodie",
  description: "",
  price: "10",
  quantity: "3",
  acceptedPaymentMethods: ["USDC"],
  type: "normal",
  eventStage: "upcoming",
  eventDate: "",
  vendor: "",
  isNew: false,
  isConsignment: false,
  supplierWallet: "",
  categoryIds: [],
  subCategoryIds: [],
  areaId: "",
};

const renderEdit = (/** @type {boolean} */ wasEventListing) =>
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
  });

  it("keeps an event listing in the Events area", () => {
    renderEdit(true);
    expect(screen.getByRole("option", { name: "Fashion" })).toBeDisabled();
    expect(screen.getByRole("option", { name: "Events" })).toBeEnabled();
  });
});
