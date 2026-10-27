import { describe, expect, it } from "vitest";
import {
  FASHION_SIZES,
  WAIST_SIZES,
  fashionSizeSystem,
  isFashionSize,
} from "./fashionSizes";
import { isCartSize } from "./shoeSizes";

describe("fashionSizes", () => {
  it("offers waist sizes W26 to W44 in inches after the letter sizes", () => {
    expect(WAIST_SIZES[0]).toBe("W26");
    expect(WAIST_SIZES.at(-1)).toBe("W44");
    expect(WAIST_SIZES).toHaveLength(14);
    expect(FASHION_SIZES.slice(0, 5)).toEqual(["S", "M", "L", "XL", "XXL"]);
  });

  it("tells a waist listing from a letter one and accepts waist sizes in the cart", () => {
    expect(fashionSizeSystem(["W30", "W32"])).toBe("waist");
    expect(fashionSizeSystem(["M"])).toBe("letter");
    expect(fashionSizeSystem([])).toBe("letter");
    expect(isFashionSize("W32")).toBe(true);
    expect(isFashionSize("W35")).toBe(false);
    expect(isCartSize("W32")).toBe(true);
  });
});
