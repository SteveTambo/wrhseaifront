import { describe, expect, it } from "vitest";
import { apiErrorMessage, asApiError } from "./apiErrorMessage";

describe("apiErrorMessage", () => {
  it("prefers the server's message", () => {
    const err = { response: { data: { message: "Wrong password" } } };
    expect(apiErrorMessage(err, "fallback")).toBe("Wrong password");
  });

  it.each([undefined, null, "boom", 42, {}, { response: {} }])(
    "falls back for %j",
    (err) => {
      expect(apiErrorMessage(err, "fallback")).toBe("fallback");
    },
  );

  it("treats non-objects as an empty error", () => {
    expect(asApiError(null)).toEqual({});
    expect(asApiError("x")).toEqual({});
  });
});
