import { describe, expect, it } from "vitest";
import { resolve } from "node:path";
import { compile } from "sass";

const css = compile(resolve("src/components/StoreMap/StoreMap.scss")).css;

// Every declaration block the stylesheet gives one selector, joined.
const rule = (selector: string) =>
  [...css.matchAll(new RegExp(selector + String.raw`\s*\{([^}]*)\}`, "g"))]
    .map((match) => match[1])
    .join("\n");

describe("store map on a phone", () => {
  it("caps the sheet so the page still shows around it", () => {
    expect(css).toMatch(/max-height:\s*min\([^;]*620px\)\s*!important/);
  });

  it("shows the map as a short strip above the city list", () => {
    expect(css).toContain("minmax(150px, clamp(150px, 24dvh, 210px))");
    expect(css).not.toContain("clamp(260px, 40dvh, 380px)");
  });

  it("sizes the country list from the room above the keyboard", () => {
    // The variable is written by useListSpaceAboveKeyboard; without these
    // rules the list ignores it and the keyboard covers the options on iOS.
    expect(rule(String.raw`\.storeMapCountryMenu`)).toContain(
      "--store-map-list-space",
    );
    expect(rule(String.raw`\.storeMapCountryMenuList`)).toContain(
      "--store-map-list-space",
    );
  });
});
