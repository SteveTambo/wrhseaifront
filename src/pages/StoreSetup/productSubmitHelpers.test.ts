import { describe, expect, it } from "vitest";
import { buildProductFields } from "./productSubmitHelpers";
import { emptyProductForm } from "./useProductDraft";

describe("buildProductFields edit mode", () => {
  it("sends description and category assignments with product edits", () => {
    const fields = buildProductFields({
      isEditMode: true,
      isCinemaListing: false,
      isFashionListing: true,
      form: {
        ...emptyProductForm,
        description: "Updated product details",
        price: "15",
        quantity: "10",
        categoryIds: ["3"],
        subCategoryIds: ["8"],
        sizes: ["S", "M"],
      },
      loadedQuantity: 10,
      loadedAreaId: 1,
      storeAreas: [{ id: 1 }, { id: 2 }],
      images: [],
      isEventListing: false,
      isPublicStore: true,
      cinemaScreening: undefined,
    });

    expect(fields).toMatchObject({
      description: "Updated product details",
      categories: [3],
      subCategories: [8],
      sizes: ["S", "M"],
    });
  });

  it("preserves canonical EU shoe sizes for sneaker edits", () => {
    const fields = buildProductFields({
      isEditMode: true,
      isCinemaListing: false,
      isFashionListing: false,
      isSneakerListing: true,
      form: {
        ...emptyProductForm,
        price: "15",
        quantity: "10",
        sizes: ["EU 38", "EU 42"],
      },
      loadedQuantity: 10,
      loadedAreaId: 3,
      storeAreas: [{ id: 3 }],
      images: [],
      isEventListing: false,
      isPublicStore: true,
      cinemaScreening: undefined,
    });

    expect(fields).toMatchObject({ sizes: ["EU 38", "EU 42"] });
  });
});
