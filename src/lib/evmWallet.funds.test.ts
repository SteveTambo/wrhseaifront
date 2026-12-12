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
import { readEvmUsdcBalance } from "./evmWalletBalance";

const account = "0x1111111111111111111111111111111111111111";
const token = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";

describe("readEvmUsdcBalance", () => {
  it("uses the connected network's token decimals", async () => {
    const provider = {
      request: vi.fn(
        async ({ method, params }: { method: string; params?: unknown[] }) => {
          if (method === "eth_chainId") return "0x13b2";
          const data = (params?.[0] as { data: string }).data;
          return data === "0x313ce567" ? "0x12" : "0xde0b6b3a7640000";
        },
      ),
    };

    await expect(readEvmUsdcBalance(provider, account)).resolves.toBe(1);
    expect(provider.request).toHaveBeenCalledWith({ method: "eth_chainId" });
    expect(provider.request).toHaveBeenCalledTimes(3);
  });

  it("returns null without a contract call on unsupported networks", async () => {
    const provider = {
      request: vi.fn(async () => "0x539"),
    };

    await expect(readEvmUsdcBalance(provider, account)).resolves.toBeNull();
    expect(provider.request).toHaveBeenCalledTimes(1);
  });
});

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
