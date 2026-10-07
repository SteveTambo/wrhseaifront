// @ts-nocheck
import { describe, it, expect, vi, beforeEach } from "vitest";

const showToast = vi.hoisted(() => vi.fn());
vi.mock("./toastStore", () => ({ showToast }));

import { requireFields, requireEmail } from "./formValidation";

beforeEach(() => showToast.mockClear());

describe("requireFields", () => {
  it("passes silently when every field has a value", () => {
    expect(requireFields([["Name", "Sam", "name"]])).toBe(true);
    expect(showToast).not.toHaveBeenCalled();
  });

  it("names every blank field, treating whitespace as blank", () => {
    expect(
      requireFields([
        ["Name", "  ", "name"],
        ["Email", "a@b.co", "email"],
        ["Message", "", "message"],
      ]),
    ).toBe(false);
    expect(showToast).toHaveBeenCalledWith(
      "Please fill in: Name, Message.",
      "error",
      5000,
    );
  });
});

describe("requireEmail", () => {
  it("rejects a malformed address", () => {
    expect(requireEmail([["Email", "not-an-email", "email"]], 0)).toBe(false);
    expect(showToast).toHaveBeenCalledWith(
      "Enter a valid email address.",
      "error",
      5000,
    );
  });

  it("accepts a well-formed address", () => {
    expect(requireEmail([["Email", "sam@example.com", "email"]], 0)).toBe(true);
  });
});
