import { describe, expect, it } from "vitest";
import { advertisingAmountToPay, advertisingFeeTotals } from "./adFeeTotals";

describe("advertisingFeeTotals", () => {
  it("adds 16% VAT and the 1.6% transaction fee to the 5 USDC ad fee", () => {
    expect(advertisingFeeTotals(5)).toEqual({
      subtotal: 5,
      vat: 0.8,
      fee: 0.08,
      total: 5.88,
    });
    expect(advertisingAmountToPay(5)).toBe("5.88");
  });
});
