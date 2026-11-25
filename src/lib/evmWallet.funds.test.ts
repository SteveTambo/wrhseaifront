import { beforeEach, describe, expect, it, vi } from "vitest";

const balances = vi.hoisted(() => ({
  usdc: 5_000_000n,
  gas: 0n,
}));

vi.mock("ethers", async (importOriginal) => {
  const real = await importOriginal<typeof import("ethers")>();
  class BrowserProvider {
    async getBalance() {
      return balances.gas;
    }
  }
  class Contract {
    async balanceOf() {
      return balances.usdc;
    }
  }
  return { ...real, BrowserProvider, Contract };
});

import { checkEvmFunds } from "./evmWalletProvider";

const account = "0x1111111111111111111111111111111111111111";
const token = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";

describe("checkEvmFunds gas copy", () => {
  beforeEach(() => {
    balances.usdc = 5_000_000n;
    balances.gas = 0n;
    (
      window as unknown as { ethereum: { request: () => Promise<null> } }
    ).ethereum = { request: async () => null };
  });

  it("tells an Arc buyer to add USDC for the network fee", async () => {
    await expect(
      checkEvmFunds(
        { chainId: 5042002, tokenIdentifier: token, name: "Arc Testnet" },
        account,
        1n,
      ),
    ).rejects.toThrow(/needs USDC on Arc Testnet/);
  });

  it("keeps the ETH or POL faucet message on other networks", async () => {
    await expect(
      checkEvmFunds(
        { chainId: 8453, tokenIdentifier: token, name: "Base" },
        account,
        1n,
      ),
    ).rejects.toThrow(/ETH or POL/);
  });
});
