import { describe, expect, it } from "vitest";
import { isSafeAdLink, isSafeStorefrontPath } from "./adLink";

describe("advertising links", () => {
  it("allows only absolute HTTP(S) destination links", () => {
    expect(isSafeAdLink("https://shop.example/collection")).toBe(true);
    expect(isSafeAdLink("http://shop.example/collection")).toBe(true);
    expect(isSafeAdLink("javascript:alert(1)")).toBe(false);
    expect(isSafeAdLink("/store/shop-a")).toBe(false);
  });

  it("accepts only same-origin storefront paths", () => {
    expect(isSafeStorefrontPath("/store/shop-a")).toBe(true);
    expect(isSafeStorefrontPath("/store/private/share-token")).toBe(true);
    expect(isSafeStorefrontPath("//evil.example/store/shop-a")).toBe(false);
    expect(isSafeStorefrontPath("javascript:alert(1)")).toBe(false);
  });
});
