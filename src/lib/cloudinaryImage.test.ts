import { describe, expect, it } from "vitest";
import { cloudinarySrcSet } from "./cloudinaryImage";

describe("cloudinarySrcSet", () => {
  it("returns ascending width candidates for Cloudinary assets", () => {
    expect(
      cloudinarySrcSet(
        "https://res.cloudinary.com/demo/image/upload/v1/products/item.jpg",
        [400, 240, 400],
      ),
    ).toBe(
      "https://res.cloudinary.com/demo/image/upload/w_240,q_auto,f_auto/v1/products/item.jpg 240w, " +
        "https://res.cloudinary.com/demo/image/upload/w_400,q_auto,f_auto/v1/products/item.jpg 400w",
    );
  });

  it("leaves non-Cloudinary URLs to the plain src fallback", () => {
    expect(cloudinarySrcSet("https://example.com/image.jpg", [240, 400])).toBe(
      undefined,
    );
  });
});
