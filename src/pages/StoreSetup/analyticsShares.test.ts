import { describe, expect, it } from "vitest";
import { roundedShares } from "./analyticsShares";

describe("roundedShares", () => {
  it("rounds chart shares to whole percentages that add up to 100", () => {
    const shares = roundedShares([789, 198, 10, 3]);

    expect(shares).toEqual([79, 20, 1, 0]);
    expect(shares.reduce((total, share) => total + share, 0)).toBe(100);
  });

  it("returns zero shares when there is no positive sales total", () => {
    expect(roundedShares([0, -5, Number.NaN])).toEqual([0, 0, 0]);
  });
});
