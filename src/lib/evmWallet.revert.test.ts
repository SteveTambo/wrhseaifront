import { describe, expect, it, vi } from "vitest";

// A saved transfer whose receipt says it reverted moved no money; that leg must be paid again.
const state = vi.hoisted(() => ({
  transfers: [] as Array<[string, bigint]>,
  events: [] as string[],
  signerAddress: undefined as string | undefined,
}));
vi.mock("ethers", async (importOriginal) => {
  const real = await importOriginal<typeof import("ethers")>();
  class BrowserProvider {
    async getSigner(address?: string) {
      state.signerAddress = address;
      return {
        getAddress: async () => "0x1111111111111111111111111111111111111111",
      };
    }
    async getNetwork() {
      return { chainId: 8453n };
    }
    async getBalance() {
      return 10n ** 18n;
    }
    async getTransaction() {
      return { hash: "0xreverted" };
    }
    async waitForTransaction() {
      return { status: 0 };
    }
  }
  class Contract {
    async balanceOf() {
      return 10n ** 12n;
    }
    async transfer(to: string, amount: bigint) {
      state.transfers.push([to, amount]);
      state.events.push("transfer");
      return { hash: "0xnew", wait: async () => ({ status: 1 }) };
    }
  }
  return { ...real, BrowserProvider, Contract };
});

import { sendEvmTransfers } from "./evmWallet";

describe("resuming after a reverted transfer", () => {
  it("pays the leg again instead of counting the failed transaction", async () => {
    const account = "0x1111111111111111111111111111111111111111";
    (window as unknown as { ethereum: unknown }).ethereum = {
      request: async ({ method }: { method: string }) =>
        method === "eth_accounts"
          ? [account]
          : method === "eth_chainId"
            ? "0x2105"
            : null,
    };
    const intent = {
      chainId: 8453,
      payer: account,
      tokenIdentifier: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
      amountUnits: "5000000",
      expiresAt: new Date(Date.now() + 600000).toISOString(),
      breakdown: { total: 5 },
      transfers: [
        {
          to: "0x2222222222222222222222222222222222222222",
          amountUnits: "5000000",
        },
      ],
    } as never;
    const onSent = vi.fn();
    const hashes = await sendEvmTransfers(
      intent,
      [0],
      { 0: "0xreverted" },
      vi.fn(),
      onSent,
    );
    expect(state.transfers).toHaveLength(1);
    expect(state.signerAddress).toBe(account);
    expect(hashes).toEqual(["0xnew"]);
    expect(onSent).toHaveBeenCalledWith(0, "0xnew");
  });

  it("marks the attempt as offered before opening the wallet transaction prompt", async () => {
    const account = "0x1111111111111111111111111111111111111111";
    (window as unknown as { ethereum: unknown }).ethereum = {
      request: async ({ method }: { method: string }) =>
        method === "eth_accounts"
          ? [account]
          : method === "eth_chainId"
            ? "0x2105"
            : null,
    };
    state.events = [];
    const intent = {
      chainId: 8453,
      payer: account,
      tokenIdentifier: "mock", // gitleaks:allow
      amountUnits: "5000000",
      expiresAt: new Date(Date.now() + 600000).toISOString(),
      breakdown: { total: 5 },
      transfers: [
        {
          to: "0x2222222222222222222222222222222222222222",
          amountUnits: "5000000",
        },
      ],
    } as never;

    await sendEvmTransfers(
      intent,
      [0],
      {},
      vi.fn(),
      vi.fn(),
      undefined,
      undefined,
      () => state.events.push("before-send"),
    );

    expect(state.events).toEqual(["before-send", "transfer"]);
  });
});
