import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Connection } from "@solana/web3.js";

const transactionFrom = vi.hoisted(() => vi.fn());
// Like the real class, its `name` stays "Error"; code must match the class.
vi.mock("@solana/web3.js", () => ({
  Transaction: { from: transactionFrom },
  SendTransactionError: class SendTransactionError extends Error {},
}));
import { SendTransactionError } from "@solana/web3.js";
// The mock class forwards its first argument to Error, so tests pass a message.
const SendError = SendTransactionError as unknown as new (
  message: string,
) => Error;

import { signSendConfirm } from "./signSendConfirm";

function makeTransaction() {
  return {
    signature: new Uint8Array(64).fill(1),
    serialize: () => new Uint8Array([1]),
    recentBlockhash: null,
  };
}

beforeEach(() => {
  vi.resetAllMocks();
  transactionFrom.mockImplementation(makeTransaction);
});

describe("signSendConfirm", () => {
  const freshBlockhash = { blockhash: "fresh", lastValidBlockHeight: 42 };
  const approve = {
    signTransaction: async <T>(transaction: T) => transaction,
  };

  it("clears the saved payment when the node definitively rejects it, and never resends", async () => {
    const order: string[] = [];
    const onSignature = vi.fn(() => {
      order.push("saved");
    });
    const onRejected = vi.fn(() => {
      order.push("rejected");
    });
    const rejection = new SendError(
      "Transaction simulation failed: custom program error: 0x1",
    );
    const connection = {
      getLatestBlockhash: vi.fn().mockResolvedValue(freshBlockhash),
      sendRawTransaction: vi.fn().mockRejectedValue(rejection),
    } as unknown as Connection;
    await expect(
      signSendConfirm(connection, approve, "dHhy", { onSignature, onRejected }),
    ).rejects.toBe(rejection);
    // Saved before the send, cleared after the refusal, so the buyer can retry.
    expect(order).toEqual(["saved", "rejected"]);
    expect(connection.sendRawTransaction).toHaveBeenCalledOnce();
  });

  it("keeps the saved payment when the failure is only a lost connection", async () => {
    const onRejected = vi.fn();
    const connection = {
      getLatestBlockhash: vi.fn().mockResolvedValue(freshBlockhash),
      sendRawTransaction: vi
        .fn()
        .mockRejectedValue(new TypeError("Failed to fetch")),
    } as unknown as Connection;
    const result = await signSendConfirm(connection, approve, "dHhy", {
      onRejected,
    });
    expect(result.confirmed).toBe(false);
    expect(onRejected).not.toHaveBeenCalled();
  });

  it("reconciles the signed transaction's own signature when the RPC returns another", async () => {
    const onSignature = vi.fn();
    const connection = {
      getLatestBlockhash: vi.fn().mockResolvedValue(freshBlockhash),
      sendRawTransaction: vi.fn().mockResolvedValue("a-different-signature"),
    } as unknown as Connection;
    const result = await signSendConfirm(connection, approve, "dHhy", {
      onSignature,
    });
    expect(result.confirmed).toBe(false);
    expect(result.signature).toBe(onSignature.mock.calls[0][0]);
    expect(result.signature).not.toBe("a-different-signature");
  });

  it("persists the embedded signature before broadcasting and retains it after a lost response", async () => {
    const onSignature = vi.fn();
    const connection = {
      getLatestBlockhash: vi
        .fn()
        .mockResolvedValue({ blockhash: "fresh", lastValidBlockHeight: 42 }),
      sendRawTransaction: vi.fn(async () => {
        expect(onSignature).toHaveBeenCalledOnce();
        throw new TypeError("Failed to fetch");
      }),
      confirmTransaction: vi.fn(),
    } as unknown as Connection;
    const result = await signSendConfirm(
      connection,
      { signTransaction: async (transaction) => transaction },
      "dHhy",
      { onSignature },
    );
    expect(result).toMatchObject({
      signature: onSignature.mock.calls[0][0],
      confirmed: false,
    });
    expect(connection.sendRawTransaction).toHaveBeenCalledOnce();
    expect(connection.getLatestBlockhash).toHaveBeenCalledOnce();
  });

  it("does not broadcast if the wallet supplied no signature", async () => {
    transactionFrom.mockReturnValue({ serialize: () => new Uint8Array([1]) });
    const connection = {
      getLatestBlockhash: vi
        .fn()
        .mockResolvedValue({ blockhash: "fresh", lastValidBlockHeight: 42 }),
      sendRawTransaction: vi.fn(),
    } as unknown as Connection;
    await expect(
      signSendConfirm(
        connection,
        { signTransaction: async (transaction) => transaction },
        "dHhy",
      ),
    ).rejects.toThrow("no transaction signature");
    expect(connection.sendRawTransaction).not.toHaveBeenCalled();
  });
  it("confirms by HTTP status polling without opening a WebSocket", async () => {
    const connection = {
      getLatestBlockhash: vi.fn().mockResolvedValue({
        blockhash: "fresh-blockhash",
        lastValidBlockHeight: 42,
      }),
      sendRawTransaction: vi
        .fn()
        .mockResolvedValue(
          "2AXDGYSE4f2sz7tvMMzyHvUfcoJmxudvdhBcmiUSo6ijwfYmfZYsKRxboQMPh3R4kUhXRVdtSXFXMheka4Rc4P2",
        ),
      confirmTransaction: vi.fn(),
      getSignatureStatuses: vi.fn().mockResolvedValue({
        value: [{ err: null, confirmationStatus: "confirmed" }],
      }),
    } as unknown as Connection;
    const provider = {
      signTransaction: vi.fn(async (transaction) => transaction),
    };

    const result = await signSendConfirm(connection, provider, "dHhy");

    expect(result).toEqual({
      signature:
        "2AXDGYSE4f2sz7tvMMzyHvUfcoJmxudvdhBcmiUSo6ijwfYmfZYsKRxboQMPh3R4kUhXRVdtSXFXMheka4Rc4P2",
      confirmed: true,
    });
    expect(connection.confirmTransaction).not.toHaveBeenCalled();
    expect(connection.getSignatureStatuses).toHaveBeenCalledWith(
      [
        "2AXDGYSE4f2sz7tvMMzyHvUfcoJmxudvdhBcmiUSo6ijwfYmfZYsKRxboQMPh3R4kUhXRVdtSXFXMheka4Rc4P2",
      ],
      { searchTransactionHistory: true },
    );
    expect(connection.sendRawTransaction).toHaveBeenCalledWith(
      expect.any(Uint8Array),
      { skipPreflight: false, preflightCommitment: "confirmed" },
    );
  });

  it("returns an unknown outcome when HTTP status polling cannot confirm", async () => {
    const connection = {
      getLatestBlockhash: vi.fn().mockResolvedValue({
        blockhash: "fresh-blockhash",
        lastValidBlockHeight: 42,
      }),
      sendRawTransaction: vi
        .fn()
        .mockResolvedValue(
          "2AXDGYSE4f2sz7tvMMzyHvUfcoJmxudvdhBcmiUSo6ijwfYmfZYsKRxboQMPh3R4kUhXRVdtSXFXMheka4Rc4P2",
        ),
      confirmTransaction: vi.fn(),
      getSignatureStatuses: vi.fn().mockResolvedValue({ value: [null] }),
    } as unknown as Connection;
    const onSignature = vi.fn();

    const result = await signSendConfirm(
      connection,
      { signTransaction: async (transaction) => transaction },
      "dHhy",
      { onSignature },
    );

    expect(result).toMatchObject({
      signature:
        "2AXDGYSE4f2sz7tvMMzyHvUfcoJmxudvdhBcmiUSo6ijwfYmfZYsKRxboQMPh3R4kUhXRVdtSXFXMheka4Rc4P2",
      confirmed: false,
    });
    expect(connection.sendRawTransaction).toHaveBeenCalledTimes(1);
    expect(connection.confirmTransaction).not.toHaveBeenCalled();
    expect(connection.getSignatureStatuses).toHaveBeenCalledTimes(3);
    expect(onSignature).toHaveBeenCalledWith(
      "2AXDGYSE4f2sz7tvMMzyHvUfcoJmxudvdhBcmiUSo6ijwfYmfZYsKRxboQMPh3R4kUhXRVdtSXFXMheka4Rc4P2",
      {
        blockhash: "fresh-blockhash",
        lastValidBlockHeight: 42,
      },
    );
  });

  it("bounds an HTTP signature-status request that never resolves", async () => {
    const connection = {
      getLatestBlockhash: vi.fn().mockResolvedValue({
        blockhash: "fresh-blockhash",
        lastValidBlockHeight: 42,
      }),
      sendRawTransaction: vi
        .fn()
        .mockResolvedValue(
          "2AXDGYSE4f2sz7tvMMzyHvUfcoJmxudvdhBcmiUSo6ijwfYmfZYsKRxboQMPh3R4kUhXRVdtSXFXMheka4Rc4P2",
        ),
      confirmTransaction: vi.fn(),
      getSignatureStatuses: vi.fn(() => new Promise(() => {})),
    } as unknown as Connection;

    const result = await signSendConfirm(
      connection,
      { signTransaction: async (transaction) => transaction },
      "dHhy",
    );

    expect(result).toMatchObject({
      signature:
        "2AXDGYSE4f2sz7tvMMzyHvUfcoJmxudvdhBcmiUSo6ijwfYmfZYsKRxboQMPh3R4kUhXRVdtSXFXMheka4Rc4P2",
      confirmed: false,
    });
    expect(connection.getSignatureStatuses).toHaveBeenCalledOnce();
    expect(connection.confirmTransaction).not.toHaveBeenCalled();
    expect(connection.sendRawTransaction).toHaveBeenCalledTimes(1);
  }, 15000);

  it("surfaces an on-chain error found through HTTP status polling", async () => {
    const connection = {
      getLatestBlockhash: vi.fn().mockResolvedValue({
        blockhash: "fresh-blockhash",
        lastValidBlockHeight: 42,
      }),
      sendRawTransaction: vi
        .fn()
        .mockResolvedValue(
          "2AXDGYSE4f2sz7tvMMzyHvUfcoJmxudvdhBcmiUSo6ijwfYmfZYsKRxboQMPh3R4kUhXRVdtSXFXMheka4Rc4P2",
        ),
      confirmTransaction: vi.fn(),
      getSignatureStatuses: vi.fn().mockResolvedValue({
        value: [{ err: { InstructionError: [0, "Custom"] } }],
      }),
    } as unknown as Connection;

    await expect(
      signSendConfirm(
        connection,
        { signTransaction: async (transaction) => transaction },
        "dHhy",
      ),
    ).rejects.toMatchObject({ code: "SOLANA_TRANSACTION_FAILED" });
    expect(connection.confirmTransaction).not.toHaveBeenCalled();
    expect(connection.getSignatureStatuses).toHaveBeenCalledOnce();
  });

  it("accepts a confirmed signature status from the HTTP RPC", async () => {
    const connection = {
      getLatestBlockhash: vi.fn().mockResolvedValue({
        blockhash: "fresh-blockhash",
        lastValidBlockHeight: 42,
      }),
      sendRawTransaction: vi
        .fn()
        .mockResolvedValue(
          "2AXDGYSE4f2sz7tvMMzyHvUfcoJmxudvdhBcmiUSo6ijwfYmfZYsKRxboQMPh3R4kUhXRVdtSXFXMheka4Rc4P2",
        ),
      confirmTransaction: vi.fn(),
      getSignatureStatuses: vi.fn().mockResolvedValue({
        value: [{ err: null, confirmationStatus: "confirmed" }],
      }),
    } as unknown as Connection;

    const result = await signSendConfirm(
      connection,
      { signTransaction: async (transaction) => transaction },
      "dHhy",
    );

    expect(result).toEqual({
      signature:
        "2AXDGYSE4f2sz7tvMMzyHvUfcoJmxudvdhBcmiUSo6ijwfYmfZYsKRxboQMPh3R4kUhXRVdtSXFXMheka4Rc4P2",
      confirmed: true,
    });
    expect(connection.confirmTransaction).not.toHaveBeenCalled();
    expect(connection.getSignatureStatuses).toHaveBeenCalledTimes(1);
  });

  it("surfaces an execution error found while polling signature status", async () => {
    const connection = {
      getLatestBlockhash: vi.fn().mockResolvedValue({
        blockhash: "fresh-blockhash",
        lastValidBlockHeight: 42,
      }),
      sendRawTransaction: vi
        .fn()
        .mockResolvedValue(
          "2AXDGYSE4f2sz7tvMMzyHvUfcoJmxudvdhBcmiUSo6ijwfYmfZYsKRxboQMPh3R4kUhXRVdtSXFXMheka4Rc4P2",
        ),
      confirmTransaction: vi.fn(),
      getSignatureStatuses: vi.fn().mockResolvedValue({
        value: [{ err: { InstructionError: [0, "Custom"] } }],
      }),
    } as unknown as Connection;

    await expect(
      signSendConfirm(
        connection,
        { signTransaction: async (transaction) => transaction },
        "dHhy",
      ),
    ).rejects.toMatchObject({ code: "SOLANA_TRANSACTION_FAILED" });
    expect(connection.confirmTransaction).not.toHaveBeenCalled();
  });
});
