import { afterEach, describe, expect, it, vi } from "vitest";
import { isExpectedClientRender, onRecoverableError } from "./hydrationErrors";

const suspense = new Error(
  "The server could not finish this Suspense boundary, likely due to an error during server rendering. Switched to client rendering.",
);

describe("hydration error filter", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("expects the Suspense fallback on the lazy sign-in routes only", () => {
    for (const path of [
      "/login",
      "/signup",
      "/forgot-password",
      "/reset-password/",
    ])
      expect(isExpectedClientRender(suspense, path)).toBe(true);
    expect(
      isExpectedClientRender(
        new Error("Minified React error #419; visit"),
        "/login",
      ),
    ).toBe(true);
    // A prerendered page must still report the same error: it is a real bug there.
    expect(isExpectedClientRender(suspense, "/")).toBe(false);
    expect(isExpectedClientRender(suspense, "/product/1")).toBe(false);
    // Other errors on a sign-in route are still reported.
    expect(
      isExpectedClientRender(
        new Error("Hydration failed because the text differs"),
        "/login",
      ),
    ).toBe(false);
  });

  it("passes everything else to the default reporter", () => {
    const report = vi.fn();
    vi.stubGlobal("reportError", report);
    const mismatch = new Error("Hydration failed");
    onRecoverableError(mismatch);
    expect(report).toHaveBeenCalledWith(mismatch);
  });
});
