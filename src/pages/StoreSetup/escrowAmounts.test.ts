import { describe, expect, it } from "vitest";
import { escrowUsdc } from "./ordersListUtils";

describe("escrow USDC amounts", () => {
  it("preserves base-unit dust and rejects invalid amounts", () => {
    expect(escrowUsdc("1234567")).toBe("1.234567 USDC");
    expect(escrowUsdc("0")).toBe("0 USDC");
    expect(escrowUsdc("-1")).toBeNull();
    expect(escrowUsdc(null)).toBeNull();
  });
});
