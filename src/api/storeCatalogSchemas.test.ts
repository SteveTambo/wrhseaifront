import { describe, expect, it } from "vitest";
import { merchantProductSchema } from "./storeCatalogSchemas";

describe("merchantProductSchema", () => {
  // Stock is nullable in the database. Coercing null to 0 made the edit form
  // send expectedQuantity: 0 for such a product, which the API rejected as
  // STOCK_CHANGED on every save.
  it("keeps a product's missing stock as null instead of 0", () => {
    expect(
      merchantProductSchema.parse({ id: 1, quantity: null }).quantity,
    ).toBe(null);
  });

  it("still reads stock sent as a number or a numeric string", () => {
    expect(merchantProductSchema.parse({ id: 1, quantity: 5 }).quantity).toBe(
      5,
    );
    expect(merchantProductSchema.parse({ id: 1, quantity: "7" }).quantity).toBe(
      7,
    );
    expect(merchantProductSchema.parse({ id: 1 }).quantity).toBeUndefined();
  });

  it("accepts the null shoeSizeSystem the API sends for non-sneaker products", () => {
    expect(
      merchantProductSchema.parse({ id: 1, shoeSizeSystem: null })
        .shoeSizeSystem,
    ).toBeNull();
  });
});
