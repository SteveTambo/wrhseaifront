import { describe, expect, it } from "vitest";
import { listingSizes } from "./productFormClassification";

describe("listingSizes", () => {
  const sizes = ["M", "EU 42", "XL", "EU 99"];

  it("keeps only shoe sizes for a sneaker listing", () => {
    expect(
      listingSizes(sizes, { isFashionListing: false, isSneakerListing: true }),
    ).toEqual(["EU 42"]);
  });

  it("keeps only apparel sizes for a fashion listing", () => {
    expect(
      listingSizes(sizes, { isFashionListing: true, isSneakerListing: false }),
    ).toEqual(["M", "XL"]);
  });

  it("sends no sizes for any other listing", () => {
    expect(
      listingSizes(sizes, { isFashionListing: false, isSneakerListing: false }),
    ).toEqual([]);
  });
});
