// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  connectionCreated: vi.fn(),
  confirmTransaction: vi.fn(),
  createAtaInstruction: vi.fn(),
  ensureConnected: vi.fn(),
  getAssociatedTokenAddress: vi.fn(),
  getLatestBlockhash: vi.fn(),
  getStoredWalletId: vi.fn(),
  sendRawTransaction: vi.fn(),
  signTransaction: vi.fn(),
}));

vi.mock("../walletProviders", () => ({
  ensureConnected: mocks.ensureConnected,
  getStoredWalletId: mocks.getStoredWalletId,
}));
vi.mock("./solanaCluster", () => ({
  getSolanaClusterConfig: () => ({ rpc: "https://solana.test" }),
  getSolanaWsEndpoint: () => "wss://solana.test/streaming",
}));
vi.mock("@solana/web3.js", () => ({
  Connection: class {
    constructor(...args) {
      mocks.connectionCreated(...args);
    }
    getLatestBlockhash = mocks.getLatestBlockhash;
    sendRawTransaction = mocks.sendRawTransaction;
    confirmTransaction = mocks.confirmTransaction;
  },
  PublicKey: class {
    constructor(value) {
      this.value = value;
    }
    toString() {
      return this.value;
    }
  },
  Transaction: class {
    instructions = [];
    add(instruction) {
      this.instructions.push(instruction);
      return this;
    }
    serialize() {
      return new Uint8Array([1, 2, 3]);
    }
  },
}));
vi.mock("@solana/spl-token", () => ({
  createAssociatedTokenAccountIdempotentInstruction: mocks.createAtaInstruction,
  getAssociatedTokenAddress: mocks.getAssociatedTokenAddress,
}));

import { createHbxTokenAccount } from "./rewardsAta";

describe("createHbxTokenAccount", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getStoredWalletId.mockReturnValue("phantom");
    mocks.ensureConnected.mockResolvedValue({
      signTransaction: mocks.signTransaction,
    });
    mocks.getAssociatedTokenAddress.mockResolvedValue("derived-hbx-ata");
    mocks.createAtaInstruction.mockReturnValue({ type: "create-ata" });
    mocks.getLatestBlockhash.mockResolvedValue({
      blockhash: "recent-blockhash",
      lastValidBlockHeight: 77,
    });
    mocks.signTransaction.mockImplementation(
      async (transaction) => transaction,
    );
    mocks.sendRawTransaction.mockResolvedValue("ata-signature");
    mocks.confirmTransaction.mockResolvedValue({ value: { err: null } });
  });

  it("has the connected wallet pay for and sign its idempotent ATA creation", async () => {
    await expect(
      createHbxTokenAccount("wallet-address", "hbx-mint-address"),
    ).resolves.toBe("ata-signature");

    expect(mocks.ensureConnected).toHaveBeenCalledWith(
      "phantom",
      "wallet-address",
    );
    expect(mocks.connectionCreated).toHaveBeenCalledWith(
      "https://solana.test",
      {
        commitment: "confirmed",
        wsEndpoint: "wss://solana.test/streaming",
      },
    );
    expect(mocks.createAtaInstruction).toHaveBeenCalledWith(
      expect.objectContaining({ value: "wallet-address" }),
      "derived-hbx-ata",
      expect.objectContaining({ value: "wallet-address" }),
      expect.objectContaining({ value: "hbx-mint-address" }),
    );
    expect(mocks.signTransaction).toHaveBeenCalledTimes(1);
    expect(mocks.sendRawTransaction).toHaveBeenCalledTimes(1);
    expect(mocks.confirmTransaction).toHaveBeenCalledWith(
      {
        signature: "ata-signature",
        blockhash: "recent-blockhash",
        lastValidBlockHeight: 77,
      },
      "confirmed",
    );
  });
});
