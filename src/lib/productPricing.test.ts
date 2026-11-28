import { describe, expect, it } from "vitest";
import { discountedProductPrice } from "./productPricing";

describe("discountedProductPrice", () => {
  it("rounds a percentage discount to the same cents used at checkout", () => {
    expect(discountedProductPrice(19.99, 25)).toBe(14.99);
  });

  it("returns the unchanged price at zero discount", () => {
    expect(discountedProductPrice("19.99", 0)).toBe(19.99);
  });

  it("rejects invalid prices and percentages", () => {
    expect(discountedProductPrice(null, 20)).toBeNull();
    expect(discountedProductPrice(20, 100)).toBeNull();
    expect(discountedProductPrice(20, 2.5)).toBeNull();
  });
});
