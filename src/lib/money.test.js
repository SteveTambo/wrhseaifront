// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import { describe, it, expect } from "vitest";
import { formatHbx, formatUsdc } from "./money";

describe("formatUsdc", () => {
  // The bug this was written for: Card.jsx builds a struck-through "was"
  // price as Number(price) + 4, and binary floating point turns 4.97 + 4
  // into 8.969999999999999, which is what a real listing displayed.
  it("kills the floating-point tail that shipped to production", () => {
    expect(formatUsdc(4.97 + 4)).toBe("8.97");
    expect(formatUsdc(8.969999999999999)).toBe("8.97");
    expect(formatUsdc(0.1 + 0.2)).toBe("0.30");
  });

  // Rounding to cents rather than to whole numbers is a deliberate
  // constraint, not an oversight: the number on the card has to be the
  // number the wallet approves. A test pins that down so nobody "tidies"
  // it into Math.round later.
  it("never rounds away real cents", () => {
    expect(formatUsdc("4.97")).toBe("4.97");
    expect(formatUsdc(4.97)).toBe("4.97");
    expect(formatUsdc("1200.50")).toBe("1200.50");
    expect(formatUsdc(0.01)).toBe("0.01");
  });

  it("drops a trailing .00 so whole prices read whole", () => {
    expect(formatUsdc("25.00")).toBe("25");
    expect(formatUsdc(25)).toBe("25");
    expect(formatUsdc("0")).toBe("0");
    expect(formatUsdc(0)).toBe("0");
  });

  // Number(null) and Number("") are both 0, which is finite — so an
  // unguarded implementation renders a product with no price as "0",
  // advertising it as free. Product.price is nullable, so this is
  // reachable from real data.
  it("shows missing prices as missing, never as free", () => {
    expect(formatUsdc(null)).toBe("—");
    expect(formatUsdc(undefined)).toBe("—");
    expect(formatUsdc("")).toBe("—");
    expect(formatUsdc("   ")).toBe("—");
  });

  it("degrades to a dash on unparseable input", () => {
    expect(formatUsdc("abc")).toBe("—");
    expect(formatUsdc(NaN)).toBe("—");
    expect(formatUsdc(Infinity)).toBe("—");
    expect(formatUsdc({})).toBe("—");
  });

  it("handles the odds and ends", () => {
    expect(formatUsdc("  12.5  ")).toBe("12.50");
    expect(formatUsdc(-3.5)).toBe("-3.50");
    expect(formatUsdc(1e-9)).toBe("0");
  });
});

describe("formatHbx", () => {
  it("keeps six decimal places for token amounts", () => {
    expect(formatHbx(12.5)).toBe("12.500000");
  });

  it("returns a dash for missing or invalid amounts", () => {
    expect(formatHbx(null)).toBe("—");
    expect(formatHbx("invalid")).toBe("—");
  });
});
