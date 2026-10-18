import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  connectionCreated: vi.fn(),
  confirmTransaction: vi.fn(),
  createAtaInstruction: vi.fn(),
  ensureConnected: vi.fn(),
  getAccountInfo: vi.fn(),
  getAssociatedTokenAddress: vi.fn(),
  getLatestBlockhash: vi.fn(),
  getStoredWalletId: vi.fn(),
  sendRawTransaction: vi.fn(),
  signTransaction: vi.fn(),
  tokenProgram: { value: "legacy-token-program" },
  token2022Program: { value: "token-2022-program" },
}));

vi.mock("../walletProviders", () => ({
  ensureConnected: mocks.ensureConnected,
  getStoredWalletId: mocks.getStoredWalletId,
}));
vi.mock("./solanaCluster", () => ({
  getSolanaClusterConfig: () => ({
    rpc: "https://solana.test",
    label: "Devnet",
  }),
  getSolanaWsEndpoint: () => "wss://solana.test/streaming",
}));
vi.mock("@solana/web3.js", () => ({
  Connection: class {
    constructor(...args: unknown[]) {
      mocks.connectionCreated(...args);
    }
    getAccountInfo = mocks.getAccountInfo;
    getLatestBlockhash = mocks.getLatestBlockhash;
    sendRawTransaction = mocks.sendRawTransaction;
    confirmTransaction = mocks.confirmTransaction;
  },
  PublicKey: class {
    value: string;
    constructor(value: string) {
      this.value = value;
    }
    toString() {
      return this.value;
    }
    equals(other: { value?: string }) {
      return this.value === other?.value;
    }
  },
  Transaction: class {
    instructions: unknown[] = [];
    add(instruction: unknown) {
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
  TOKEN_PROGRAM_ID: mocks.tokenProgram,
  TOKEN_2022_PROGRAM_ID: mocks.token2022Program,
}));

import { createHbxTokenAccount } from "./rewardsAta";

describe("createHbxTokenAccount", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getStoredWalletId.mockReturnValue("phantom");
    mocks.ensureConnected.mockResolvedValue({
      signTransaction: mocks.signTransaction,
    });
    mocks.getAccountInfo.mockResolvedValue({
      owner: { equals: (program: unknown) => program === mocks.tokenProgram },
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
      mocks.tokenProgram,
    );
    expect(mocks.getAssociatedTokenAddress).toHaveBeenCalledWith(
      expect.objectContaining({ value: "hbx-mint-address" }),
      expect.objectContaining({ value: "wallet-address" }),
      false,
      mocks.tokenProgram,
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

  it("uses the mint's Token-2022 program when deriving and creating its ATA", async () => {
    mocks.getAccountInfo.mockResolvedValue({
      owner: {
        equals: (program: unknown) => program === mocks.token2022Program,
      },
    });

    await createHbxTokenAccount("wallet-address", "hbx-mint-address");

    expect(mocks.getAssociatedTokenAddress).toHaveBeenCalledWith(
      expect.objectContaining({ value: "hbx-mint-address" }),
      expect.objectContaining({ value: "wallet-address" }),
      false,
      mocks.token2022Program,
    );
    expect(mocks.createAtaInstruction).toHaveBeenCalledWith(
      expect.objectContaining({ value: "wallet-address" }),
      "derived-hbx-ata",
      expect.objectContaining({ value: "wallet-address" }),
      expect.objectContaining({ value: "hbx-mint-address" }),
      mocks.token2022Program,
    );
  });

  it("explains when the rewards mint is absent from the selected cluster", async () => {
    mocks.getAccountInfo.mockResolvedValue(null);

    await expect(
      createHbxTokenAccount("wallet-address", "hbx-mint-address"),
    ).rejects.toThrow(/not available on Devnet/);
    expect(mocks.signTransaction).not.toHaveBeenCalled();
  });

  it("rejects a mint owned by an unsupported program", async () => {
    mocks.getAccountInfo.mockResolvedValue({
      owner: { equals: (_program: unknown) => false },
    });

    await expect(
      createHbxTokenAccount("wallet-address", "hbx-mint-address"),
    ).rejects.toThrow(/not owned by a supported/);
    expect(mocks.signTransaction).not.toHaveBeenCalled();
  });
});
