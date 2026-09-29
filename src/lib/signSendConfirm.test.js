// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import { beforeEach, describe, expect, it, vi } from "vitest";

const transactionFrom = vi.hoisted(() => vi.fn());
vi.mock("@solana/web3.js", () => ({
  Transaction: { from: transactionFrom },
}));

import { signSendConfirm } from "./signSendConfirm";

function makeTransaction() {
  return { serialize: () => new Uint8Array([1]), recentBlockhash: null };
}

beforeEach(() => {
  vi.resetAllMocks();
  transactionFrom.mockImplementation(makeTransaction);
});

describe("signSendConfirm", () => {
  it("uses the blockhash strategy and checks a confirmed result", async () => {
    const connection = {
      getLatestBlockhash: vi.fn().mockResolvedValue({
        blockhash: "fresh-blockhash",
        lastValidBlockHeight: 42,
      }),
      sendRawTransaction: vi.fn().mockResolvedValue("sig-1"),
      confirmTransaction: vi.fn().mockResolvedValue({ value: { err: null } }),
    };
    const provider = {
      signTransaction: vi.fn(async (transaction) => transaction),
    };

    const result = await signSendConfirm(connection, provider, "dHhy");

    expect(result).toEqual({ signature: "sig-1", confirmed: true });
    expect(connection.confirmTransaction).toHaveBeenCalledWith(
      {
        signature: "sig-1",
        blockhash: "fresh-blockhash",
        lastValidBlockHeight: 42,
      },
      "confirmed",
    );
    expect(connection.sendRawTransaction).toHaveBeenCalledWith(
      expect.any(Uint8Array),
      { skipPreflight: false, preflightCommitment: "confirmed" },
    );
  });

  it("checks signature status and returns an unknown outcome after a timeout", async () => {
    const connection = {
      getLatestBlockhash: vi.fn().mockResolvedValue({
        blockhash: "fresh-blockhash",
        lastValidBlockHeight: 42,
      }),
      sendRawTransaction: vi.fn().mockResolvedValue("sig-timeout"),
      confirmTransaction: vi
        .fn()
        .mockRejectedValue(
          new Error(
            "Transaction was not confirmed: unknown if succeeded or failed",
          ),
        ),
      getSignatureStatuses: vi.fn().mockResolvedValue({ value: [null] }),
    };
    const onSignature = vi.fn();

    const result = await signSendConfirm(
      connection,
      { signTransaction: async (transaction) => transaction },
      "dHhy",
      { onSignature },
    );

    expect(result).toMatchObject({
      signature: "sig-timeout",
      confirmed: false,
    });
    expect(connection.sendRawTransaction).toHaveBeenCalledTimes(1);
    expect(connection.getSignatureStatuses).toHaveBeenCalledTimes(3);
    expect(onSignature).toHaveBeenCalledWith("sig-timeout", {
      blockhash: "fresh-blockhash",
      lastValidBlockHeight: 42,
    });
  });

  it("bounds an RPC confirmation call that never resolves", async () => {
    const connection = {
      getLatestBlockhash: vi.fn().mockResolvedValue({
        blockhash: "fresh-blockhash",
        lastValidBlockHeight: 42,
      }),
      sendRawTransaction: vi.fn().mockResolvedValue("sig-pending"),
      confirmTransaction: vi.fn(() => new Promise(() => {})),
      getSignatureStatuses: vi.fn().mockResolvedValue({ value: [null] }),
    };

    const result = await signSendConfirm(
      connection,
      { signTransaction: async (transaction) => transaction },
      "dHhy",
    );

    expect(result).toMatchObject({
      signature: "sig-pending",
      confirmed: false,
    });
    expect(connection.getSignatureStatuses).toHaveBeenCalledTimes(3);
    expect(connection.sendRawTransaction).toHaveBeenCalledTimes(1);
  }, 15000);

  it("surfaces an on-chain error instead of treating it as a timeout", async () => {
    const connection = {
      getLatestBlockhash: vi.fn().mockResolvedValue({
        blockhash: "fresh-blockhash",
        lastValidBlockHeight: 42,
      }),
      sendRawTransaction: vi.fn().mockResolvedValue("sig-failed"),
      confirmTransaction: vi.fn().mockResolvedValue({
        value: { err: { InstructionError: [0, "Custom"] } },
      }),
      getSignatureStatuses: vi.fn(),
    };

    await expect(
      signSendConfirm(
        connection,
        { signTransaction: async (transaction) => transaction },
        "dHhy",
      ),
    ).rejects.toMatchObject({ code: "SOLANA_TRANSACTION_FAILED" });
    expect(connection.getSignatureStatuses).not.toHaveBeenCalled();
  });

  it("accepts a signature status that reaches confirmed after an RPC timeout", async () => {
    const connection = {
      getLatestBlockhash: vi.fn().mockResolvedValue({
        blockhash: "fresh-blockhash",
        lastValidBlockHeight: 42,
      }),
      sendRawTransaction: vi.fn().mockResolvedValue("sig-late-confirmed"),
      confirmTransaction: vi.fn().mockRejectedValue(new Error("RPC timeout")),
      getSignatureStatuses: vi.fn().mockResolvedValue({
        value: [{ err: null, confirmationStatus: "confirmed" }],
      }),
    };

    const result = await signSendConfirm(
      connection,
      { signTransaction: async (transaction) => transaction },
      "dHhy",
    );

    expect(result).toEqual({
      signature: "sig-late-confirmed",
      confirmed: true,
    });
    expect(connection.getSignatureStatuses).toHaveBeenCalledTimes(1);
  });

  it("surfaces an execution error found while polling signature status", async () => {
    const connection = {
      getLatestBlockhash: vi.fn().mockResolvedValue({
        blockhash: "fresh-blockhash",
        lastValidBlockHeight: 42,
      }),
      sendRawTransaction: vi.fn().mockResolvedValue("sig-status-error"),
      confirmTransaction: vi.fn().mockRejectedValue(new Error("RPC timeout")),
      getSignatureStatuses: vi.fn().mockResolvedValue({
        value: [{ err: { InstructionError: [0, "Custom"] } }],
      }),
    };

    await expect(
      signSendConfirm(
        connection,
        { signTransaction: async (transaction) => transaction },
        "dHhy",
      ),
    ).rejects.toMatchObject({ code: "SOLANA_TRANSACTION_FAILED" });
  });
});
