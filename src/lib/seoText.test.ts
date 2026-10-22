import { describe, expect, it } from "vitest";
import {
  productDescription,
  sentence,
  storeDescription,
  summarize,
} from "./seoText";

describe("seoText", () => {
  it("builds a product description with price, store and merchant text", () => {
    expect(
      productDescription({
        title: "Crew Neck (Black)",
        price: "50",
        storeName: "URBAN REVOLT",
        description: "Oversized  crewneck",
      }),
    ).toBe(
      "Crew Neck (Black) for 50 USDC from URBAN REVOLT on WRHSE. Oversized crewneck. Pay from your own wallet.",
    );
  });

  it("leaves out what a product doesn't have", () => {
    expect(productDescription({ title: "Tote" })).toBe(
      "Tote on WRHSE. Pay from your own wallet.",
    );
    expect(productDescription({})).toBeUndefined();
  });

  it("describes a store with its place and area", () => {
    expect(
      storeDescription({
        name: "URBAN REVOLT",
        description: "Nairobi based streetwear brand",
        city: "Nairobi",
        country: "KE",
        areaName: "Accessories",
      }),
    ).toBe(
      "Nairobi based streetwear brand. Shop URBAN REVOLT from Nairobi, KE in Accessories on WRHSE and pay in USDC from your own wallet.",
    );
  });

  it("trims long text on a word to at most 155 characters", () => {
    const text = summarize(["word ".repeat(60)]);
    expect(text.length).toBeLessThanOrEqual(155);
    expect(text.endsWith("word…")).toBe(true);
  });

  it("only adds a full stop when the text has no ending", () => {
    expect(sentence("Hello")).toBe("Hello.");
    expect(sentence("Hello!")).toBe("Hello!");
    expect(sentence("")).toBe("");
  });
});
