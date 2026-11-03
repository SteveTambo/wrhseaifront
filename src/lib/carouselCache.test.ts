import { beforeEach, describe, expect, it } from "vitest";
import { readCarouselCache, writeCarouselCache } from "./carouselCache";

const slide = {
  slot: 1,
  url: "https://res.cloudinary.com/demo/a.jpg",
  alt: "A",
};

beforeEach(() => localStorage.clear());

describe("carousel cache", () => {
  it("returns nothing until something has been saved", () => {
    expect(readCarouselCache()).toBeNull();
  });

  it("returns what was saved, including an empty list", () => {
    writeCarouselCache([slide]);
    expect(readCarouselCache()).toEqual([slide]);
    writeCarouselCache([]);
    expect(readCarouselCache()).toEqual([]);
  });

  it("remembers a safe destination link and drops an unsafe cached link", () => {
    const withLink = { ...slide, link: "https://shop.example/collection" };
    const withStore = {
      ...slide,
      storeSlug: "shop-a",
      storePath: "/store/private/share-token",
    };
    writeCarouselCache([withLink, withStore]);
    expect(readCarouselCache()).toEqual([withLink, withStore]);
    localStorage.setItem(
      "wrhse_carousel",
      JSON.stringify({
        at: Date.now(),
        slides: [
          {
            ...slide,
            link: "javascript:alert(1)",
            storePath: "//evil.example/store/shop-a",
          },
        ],
      }),
    );
    expect(readCarouselCache()).toEqual([slide]);
  });

  it("treats an old answer as unknown", () => {
    writeCarouselCache([slide], 1_000);
    expect(readCarouselCache(1_000 + 6 * 60 * 60 * 1000 + 1)).toBeNull();
    expect(readCarouselCache(1_000 + 60 * 1000)).toEqual([slide]);
  });

  it("ignores damaged or unsafe entries", () => {
    localStorage.setItem("wrhse_carousel", "{not json");
    expect(readCarouselCache()).toBeNull();
    localStorage.setItem(
      "wrhse_carousel",
      JSON.stringify({
        at: Date.now(),
        slides: [slide, { slot: 2, url: "javascript:alert(1)" }, null],
      }),
    );
    expect(readCarouselCache()).toEqual([slide]);
  });
});
