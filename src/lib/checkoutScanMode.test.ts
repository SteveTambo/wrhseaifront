import { describe, expect, it } from "vitest";
import { checkoutOffersScan } from "./checkoutScanMode";

describe("checkoutOffersScan", () => {
  it("offers Solana scan on desktop and never offers Arc scan", () => {
    expect(
      checkoutOffersScan({
        isEvm: false,
        paymentChain: "solana",
        mobile: false,
        androidWallet: false,
      }),
    ).toBe(true);
    expect(
      checkoutOffersScan({
        isEvm: true,
        paymentChain: "evm:5042002",
        mobile: false,
        androidWallet: false,
      }),
    ).toBe(false);
    expect(
      checkoutOffersScan({
        isEvm: true,
        paymentChain: "evm:5042002",
        mobile: true,
        androidWallet: false,
      }),
    ).toBe(false);
    expect(
      checkoutOffersScan({
        isEvm: true,
        paymentChain: "evm:5042002",
        mobile: false,
        androidWallet: true,
      }),
    ).toBe(false);
    expect(
      checkoutOffersScan({
        isEvm: true,
        paymentChain: "evm:84532",
        mobile: false,
        androidWallet: false,
      }),
    ).toBe(false);
  });
});
