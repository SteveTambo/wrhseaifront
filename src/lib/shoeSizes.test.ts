import { describe, expect, it } from "vitest";
import { canonicalShoeSize, isCartSize } from "./shoeSizes";

describe("isCartSize", () => {
  it("accepts apparel sizes and shoe sizes in every display system", () => {
    for (const size of ["S", "XXL", "EU 42", "UK 8", "US 8.5", "26.5 cm"])
      expect(isCartSize(size)).toBe(true);
  });

  it("rejects anything the checkout API would refuse", () => {
    for (const size of ["", "XS", "EU 99", "UK 8.5", 42, null, undefined])
      expect(isCartSize(size)).toBe(false);
  });

  it("agrees with the canonical EU mapping", () => {
    expect(canonicalShoeSize("UK 8")).toBe("EU 42");
  });
});
