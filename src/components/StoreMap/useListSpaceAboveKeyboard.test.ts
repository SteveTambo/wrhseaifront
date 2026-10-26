import { describe, expect, it } from "vitest";
import { listSpaceBelow } from "./useListSpaceAboveKeyboard";

describe("listSpaceBelow", () => {
  it("measures from the field's bottom edge to the visible bottom, less a gutter", () => {
    // Field ends at y=240; the keyboard leaves 500px of visible page.
    expect(listSpaceBelow({ fieldBottom: 240, top: 0, height: 500 })).toBe(
      500 - 240 - 12,
    );
  });

  it("accounts for iOS scrolling the visual viewport down the page", () => {
    expect(listSpaceBelow({ fieldBottom: 340, top: 100, height: 400 })).toBe(
      100 + 400 - 340 - 12,
    );
  });

  it("never returns less than a few rows, so the list stays usable", () => {
    expect(listSpaceBelow({ fieldBottom: 480, top: 0, height: 500 })).toBe(132);
  });
});
