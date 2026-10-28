import { describe, expect, it } from "vitest";
import {
  FASHION_SIZES,
  LETTER_SIZES,
  MEN_SHIRT_COLLAR_SIZES,
  MEN_SUIT_SIZES,
  UK_DRESS_SIZES,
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
    expect(LETTER_SIZES).toEqual(["XS", "S", "M", "L", "XL", "XXL", "XXXL"]);
    expect(FASHION_SIZES.slice(0, 7)).toEqual(LETTER_SIZES);
  });

  it("recognizes collar and UK dress systems and keeps them valid in carts", () => {
    expect(MEN_SHIRT_COLLAR_SIZES).toContain("C14.5");
    expect(UK_DRESS_SIZES).toContain("UK 12");
    expect(fashionSizeSystem(["C14", "C14.5"])).toBe("shirtCollar");
    expect(fashionSizeSystem(["UK 8", "UK 10"])).toBe("ukDress");
    expect(isFashionSize("C14.5")).toBe(true);
    expect(isFashionSize("UK 12")).toBe(true);
    expect(isCartSize("C14.5")).toBe(true);
    expect(isCartSize("UK 12")).toBe(true);
  });

  it("supports men's suit sizes with chest and jacket-length codes", () => {
    expect(MEN_SUIT_SIZES).toHaveLength(33);
    expect(MEN_SUIT_SIZES).toContain("34S");
    expect(MEN_SUIT_SIZES).toContain("38R");
    expect(MEN_SUIT_SIZES).toContain("54L");
    expect(fashionSizeSystem(["38S", "38R", "38L"])).toBe("menSuit");
    expect(isFashionSize("38R")).toBe(true);
    expect(isCartSize("38R")).toBe(true);
    expect(isFashionSize("38X")).toBe(false);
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
