import { describe, expect, it } from "vitest";
import { showChainPicker } from "./evmFeature";

const base = {
  evmAvailable: true,
  solanaAddress: "So1",
  walletId: "phantom",
  onEvm: false,
};

describe("showChainPicker", () => {
  it("offers networks to a connected Phantom buyer", () => {
    expect(showChainPicker(base)).toBe(true);
  });
  it("offers networks to Solflare and mobile-wallet buyers", () => {
    expect(showChainPicker({ ...base, walletId: "solflare" })).toBe(true);
    expect(showChainPicker({ ...base, walletId: "mwa" })).toBe(true);
  });
  it("offers networks before a wallet is connected, such as scan-to-pay", () => {
    expect(showChainPicker({ ...base, solanaAddress: null })).toBe(true);
  });
  it("offers none when the merchant accepts no EVM network", () => {
    expect(showChainPicker({ ...base, evmAvailable: false })).toBe(false);
  });
  it("keeps the picker for a buyer already on an EVM network so they can switch back", () => {
    expect(
      showChainPicker({
        ...base,
        solanaAddress: null,
        walletId: null,
        onEvm: true,
      }),
    ).toBe(true);
  });
});
