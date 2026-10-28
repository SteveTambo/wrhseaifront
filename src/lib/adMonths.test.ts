import { describe, expect, it } from "vitest";
import { lastDisplayDay, monthLabel, nairobiDate } from "./adMonths";

describe("adMonths", () => {
  it("labels a month", () =>
    expect(monthLabel("2026-11")).toBe("November 2026"));
  it("shows dates on the Nairobi clock", () => {
    // 21:00 UTC on the 31st is midnight in Nairobi: already November 1st.
    expect(nairobiDate("2026-10-31T21:00:00Z")).toBe("1 Nov 2026");
    expect(nairobiDate(null)).toBe("");
    expect(nairobiDate("not-a-date")).toBe("");
    expect(lastDisplayDay("not-a-date")).toBe("");
  });
  it("names the last day a photo is shown, not the first day after", () => {
    expect(lastDisplayDay("2026-11-30T21:00:00Z")).toBe("30 Nov 2026");
  });
});
