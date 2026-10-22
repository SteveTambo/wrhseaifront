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
