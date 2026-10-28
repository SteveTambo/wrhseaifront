import { describe, expect, it } from "vitest";
import { canonicalShoeSize, displayShoeSize, isCartSize } from "./shoeSizes";

describe("isCartSize", () => {
  it("accepts apparel sizes and shoe sizes in every display system", () => {
    for (const size of ["S", "XXL", "EU 42", "UK 8", "US 8.5", "26.5 cm"])
      expect(isCartSize(size)).toBe(true);
  });

  it("rejects anything the checkout API would refuse", () => {
    for (const size of ["", "EU 99", "UK 8.5", 42, null, undefined])
      expect(isCartSize(size)).toBe(false);
  });

  it("accepts the expanded API-supported letter size range", () => {
    expect(isCartSize("XS")).toBe(true);
    expect(isCartSize("XXXL")).toBe(true);
  });

  it("agrees with the canonical EU mapping", () => {
    expect(canonicalShoeSize("UK 8")).toBe("EU 42");
  });

  it("displays canonical inventory sizes in the selected merchant system", () => {
    expect(displayShoeSize("EU 40", "UK")).toBe("6.5");
    expect(displayShoeSize("EU 40", "US")).toBe("7");
    expect(displayShoeSize("EU 40", "CM")).toBe("25");
    expect(displayShoeSize("EU 40", "EU")).toBe("40");
  });
});
