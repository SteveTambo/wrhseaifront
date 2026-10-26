import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { formatEventDate } from "./formatEventDate";

// An event's end date is a calendar day stored as midnight UTC. Make every
// date format as it would for a viewer in Sao Paulo (west of UTC) unless the
// caller names a time zone itself, where reading it in local time shows the
// day before.
const realFormat = Date.prototype.toLocaleDateString;
beforeEach(() => {
  vi.spyOn(Date.prototype, "toLocaleDateString").mockImplementation(function (
    this: Date,
    locale?: Intl.LocalesArgument,
    options?: Intl.DateTimeFormatOptions,
  ) {
    return realFormat.call(this, locale, {
      timeZone: "America/Sao_Paulo",
      ...options,
    });
  });
});
afterEach(() => vi.restoreAllMocks());

describe("formatEventDate", () => {
  it("shows the stored calendar day, whatever the viewer's time zone", () => {
    // Sanity: read in the viewer's own zone, the stored day is the one before.
    expect(
      new Date("2026-11-01T00:00:00.000Z").toLocaleDateString("en-GB"),
    ).toBe("31/10/2026");
    expect(formatEventDate("2026-11-01T00:00:00.000Z", "en-GB")).toBe(
      "01/11/2026",
    );
    expect(formatEventDate(new Date("2026-11-01T00:00:00Z"), "en-US")).toBe(
      "11/1/2026",
    );
  });

  it("returns an empty string for a missing or invalid date", () => {
    expect(formatEventDate("not a date")).toBe("");
    expect(formatEventDate("")).toBe("");
    expect(formatEventDate(null)).toBe("");
    expect(formatEventDate(undefined)).toBe("");
  });
});
