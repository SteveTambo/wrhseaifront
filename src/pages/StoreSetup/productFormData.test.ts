import { describe, expect, it } from "vitest";
import { productDraftFromListing } from "./productFormData";

describe("productDraftFromListing Fashion stock", () => {
  it("hydrates private ticket links for editing", () => {
    const form = productDraftFromListing({
      musicLink: "https://soundcloud.com/private-set",
      locationLink: "https://maps.example/secret-venue",
    });

    expect(form.musicLink).toBe("https://soundcloud.com/private-set");
    expect(form.locationLink).toBe("https://maps.example/secret-venue");
  });

  it("splits an unmigrated product's real stock across its sizes without changing the total", () => {
    const form = productDraftFromListing({
      sizes: ["S", "M"],
      quantity: 12,
    });

    expect(form.sizeInventory).toEqual({ S: 6, M: 6 });
    expect(form.quantity).toBe(12);
  });

  it("gives the remainder to the first sizes, so 7 over two sizes is still 7", () => {
    const form = productDraftFromListing({
      sizes: ["S", "M"],
      quantity: 7,
    });

    expect(form.sizeInventory).toEqual({ S: 4, M: 3 });
    expect(form.quantity).toBe(7);
  });

  it("keeps a sold-out unmigrated product sold out", () => {
    const form = productDraftFromListing({ sizes: ["S", "M"], quantity: 0 });

    expect(form.sizeInventory).toEqual({ S: 0, M: 0 });
    expect(form.quantity).toBe(0);
  });

  it("falls back to 100 units a size only when the listing has no stock figure", () => {
    const form = productDraftFromListing({ sizes: ["S", "M"] });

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
