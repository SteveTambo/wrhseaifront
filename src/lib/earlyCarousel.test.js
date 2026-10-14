import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { beforeEach, describe, expect, it } from "vitest";
import { readCarouselCache, writeCarouselCache } from "./carouselCache";
import { cloudinaryUrl } from "./cloudinaryImage";

const source = fs.readFileSync(
  path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    "../../public/early-carousel.js",
  ),
  "utf8",
);
const run = () => new Function(source)();
const ad = {
  slot: 1,
  url: "https://res.cloudinary.com/demo/image/upload/v1/ads/p1.jpg",
  alt: "Brand",
};

beforeEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute("data-hero-ad");
  document.head
    .querySelectorAll("link[rel=preload]")
    .forEach((el) => el.remove());
  window.history.pushState({}, "", "/");
});

describe("public/early-carousel.js", () => {
  it("does nothing when nothing is remembered", () => {
    run();
    expect(document.documentElement).not.toHaveAttribute("data-hero-ad");
  });

  it("marks the page and preloads the photo the slider will show", () => {
    writeCarouselCache([ad]);
    run();

    expect(document.documentElement).toHaveAttribute("data-hero-ad", "1");
    const link = /** @type {HTMLLinkElement} */ (
      document.head.querySelector("link[rel=preload]")
    );
    // The same URLs the slider's own <img> asks for.
    expect(link.getAttribute("href")).toBe(cloudinaryUrl(ad.url, 1600));
    expect(link.getAttribute("imagesrcset")).toBe(
      `${cloudinaryUrl(ad.url, 800)} 800w, ${cloudinaryUrl(ad.url, 1600)} 1600w`,
    );
    expect(link.getAttribute("imagesizes")).toBe("100vw");
  });

  it("reads the same cache the slider writes, and honours its age limit", () => {
    writeCarouselCache([ad], Date.now() - 7 * 60 * 60 * 1000);
    expect(readCarouselCache()).toBeNull();
    run();
    expect(document.documentElement).not.toHaveAttribute("data-hero-ad");
  });

  it("leaves the default photo alone when the first slot has no advertisement", () => {
    writeCarouselCache([{ ...ad, slot: 2 }]);
    run();
    expect(document.documentElement).not.toHaveAttribute("data-hero-ad");
  });

  it("only acts on the homepage", () => {
    writeCarouselCache([ad]);
    window.history.pushState({}, "", "/area/fashion");
    run();
    expect(document.documentElement).not.toHaveAttribute("data-hero-ad");
  });

  it("ignores a non-http photo address", () => {
    writeCarouselCache([{ ...ad, url: "javascript:alert(1)" }]);
    run();
    expect(document.documentElement).not.toHaveAttribute("data-hero-ad");
  });
});
