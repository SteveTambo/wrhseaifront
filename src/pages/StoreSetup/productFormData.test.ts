import { describe, expect, it } from "vitest";
import { productDraftFromListing } from "./productFormData";

describe("productDraftFromListing Fashion stock", () => {
  it("defaults unmigrated apparel sizes to 100 units each", () => {
    const form = productDraftFromListing({
      sizes: ["S", "M"],
      quantity: 12,
    });

    expect(form.sizeInventory).toEqual({ S: 100, M: 100 });
    expect(form.quantity).toBe(200);
  });

  it("keeps persisted per-size inventory and its aggregate quantity", () => {
    const form = productDraftFromListing({
      sizes: ["S", "M"],
      sizeInventory: { S: 4, M: 6 },
      quantity: 10,
    });

    expect(form.sizeInventory).toEqual({ S: 4, M: 6 });
    expect(form.quantity).toBe(10);
  });
});
