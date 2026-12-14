import { describe, expect, it } from "vitest";
import { buildProductFields } from "./productSubmitHelpers";
import { emptyProductForm } from "./useProductDraft";

describe("buildProductFields edit mode", () => {
  it("trims event links and clears blank links on create", () => {
    const fields = buildProductFields({
      isEditMode: false,
      isCinemaListing: false,
      isFashionListing: false,
      form: {
        ...emptyProductForm,
        title: "Listening party",
        price: "15",
        quantity: "10",
        musicLink: " https://soundcloud.com/private-set ",
        locationLink: " https://maps.example/secret-venue ",
      },
      loadedQuantity: null,
      loadedAreaId: null,
      storeAreas: [],
      images: [],
      isEventListing: true,
      isPublicStore: true,
      cinemaScreening: undefined,
    });

    expect(fields).toMatchObject({
      musicLink: "https://soundcloud.com/private-set",
      locationLink: "https://maps.example/secret-venue",
    });
  });

  it("sends description and category assignments with product edits", () => {
    const fields = buildProductFields({
      isEditMode: true,
      isCinemaListing: false,
      isFashionListing: true,
      form: {
        ...emptyProductForm,
        description: "Updated product details",
        price: "15",
        discountPercent: 25,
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
      discountPercent: 25,
      categories: [3],
      subCategories: [8],
      sizes: ["S", "M"],
    });
  });
});

describe("buildProductFields ticket-link edit mode", () => {
  it("trims private ticket links on edit", () => {
    const fields = buildProductFields({
      isEditMode: true,
      isCinemaListing: false,
      isFashionListing: false,
      form: {
        ...emptyProductForm,
        title: "Listening party",
        price: "15",
        quantity: "10",
        musicLink: " https://soundcloud.com/private-set ",
        locationLink: " https://maps.example/secret-venue ",
      },
      loadedQuantity: 10,
      loadedAreaId: 2,
      storeAreas: [{ id: 2 }],
      images: [],
      isEventListing: true,
      isPublicStore: true,
      cinemaScreening: undefined,
    });

    expect(fields).toMatchObject({
      musicLink: "https://soundcloud.com/private-set",
      locationLink: "https://maps.example/secret-venue",
    });
  });
});

describe("buildProductFields sneaker sizes", () => {
  it("sends canonical EU sizes and inventory on create, with no sizing system", () => {
    const fields = buildProductFields({
      isEditMode: false,
      isCinemaListing: false,
      isFashionListing: false,
      isSneakerListing: true,
      form: {
        ...emptyProductForm,
        title: "Runner",
        price: "15",
        discountPercent: 20,
        quantity: 2,
        sizes: ["EU 40"],
        sizeInventory: { "EU 40": 2 },
      },
      loadedQuantity: null,
      loadedAreaId: 3,
      storeAreas: [{ id: 3 }],
      images: [],
      isEventListing: false,
      isPublicStore: true,
      cinemaScreening: undefined,
    });

    expect(fields).toMatchObject({
      discountPercent: 20,
      sizes: ["EU 40"],
      sizeInventory: { "EU 40": 2 },
    });
    expect(fields).not.toHaveProperty("shoeSizeSystem");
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

  it("sends each size quantity and the derived total for tracked sneakers", () => {
    const fields = buildProductFields({
      isEditMode: true,
      isCinemaListing: false,
      isFashionListing: false,
      isSneakerListing: true,
      form: {
        ...emptyProductForm,
        price: "15",
        quantity: 3,
        sizes: ["EU 40", "EU 41"],
        sizeInventory: { "EU 40": 2, "EU 41": 1 },
      },
      loadedQuantity: 5,
      loadedAreaId: 3,
      storeAreas: [{ id: 3 }],
      images: [],
      isEventListing: false,
      isPublicStore: true,
      cinemaScreening: undefined,
    });

    expect(fields).toMatchObject({
      quantity: 3,
      expectedQuantity: 5,
      sizes: ["EU 40", "EU 41"],
      sizeInventory: { "EU 40": 2, "EU 41": 1 },
    });
  });

  it("sends Fashion stock per selected size and derives the total", () => {
    const fields = buildProductFields({
      isEditMode: false,
      isCinemaListing: false,
      isFashionListing: true,
      form: {
        ...emptyProductForm,
        title: "Tee",
        price: "15",
        quantity: 8,
        sizes: ["S", "M"],
        sizeInventory: { S: 3, M: 5 },
      },
      loadedQuantity: null,
      loadedAreaId: 3,
      storeAreas: [{ id: 3 }],
      images: [],
      isEventListing: false,
      isPublicStore: true,
      cinemaScreening: undefined,
    });

    expect(fields).toMatchObject({
      sizes: ["S", "M"],
      sizeInventory: { S: 3, M: 5 },
      quantity: 8,
    });
    expect(fields.sizeInventory).not.toBeNull();
  });
});
