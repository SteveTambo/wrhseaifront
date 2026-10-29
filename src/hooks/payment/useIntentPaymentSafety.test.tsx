import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, beforeEach, afterEach, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  post: vi.fn(),
  get: vi.fn(),
  ensureConnected: vi.fn(),
  getStoredWalletId: vi.fn(),
  clearStoredWallet: vi.fn(),
  showToast: vi.fn(),
  transaction: vi.fn(),
  Connection: vi.fn(),
  recover: vi.fn(),
  connection: {
    getLatestBlockhash: vi.fn(),
    getSignatureStatuses: vi.fn(),
    sendRawTransaction: vi.fn(),
    confirmTransaction: vi.fn(),
  },
}));

vi.mock("../../makePaymentsRequest", () => ({
  makePaymentsRequest: { post: mocks.post, get: mocks.get },
}));
vi.mock("../../lib/recoverPendingPayment", () => ({
  recoverPendingPayment: mocks.recover,
}));
vi.mock("../../lib/toastStore", () => ({ showToast: mocks.showToast }));
vi.mock("../../walletProviders", () => ({
  ensureConnected: mocks.ensureConnected,
  getStoredWalletId: mocks.getStoredWalletId,
  clearStoredWallet: mocks.clearStoredWallet,
}));
vi.mock("@solana/web3.js", () => ({
  Connection: mocks.Connection,
  Transaction: { from: mocks.transaction },
  // signSendConfirm matches the class; like the real one, its name is "Error".
  SendTransactionError: class SendTransactionError extends Error {},
}));

import useIntentPayment from "./useIntentPayment";

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  mocks.Connection.mockImplementation(function () {
    return mocks.connection;
  });
  mocks.getStoredWalletId.mockReturnValue("phantom");
  mocks.ensureConnected.mockResolvedValue({
    signTransaction: vi.fn(async (transaction) => transaction),
  });
  mocks.post
    .mockResolvedValueOnce({ data: { transaction: "dHhy" } })
    .mockResolvedValueOnce({ data: { registered: true } })
    .mockResolvedValueOnce({ data: { success: true } });
  mocks.transaction.mockImplementation(() => ({
    signature: new Uint8Array(64).fill(1),
    serialize: () => new Uint8Array([1, 2, 3]),
  }));
  mocks.connection.sendRawTransaction.mockResolvedValue(
    "2AXDGYSE4f2sz7tvMMzyHvUfcoJmxudvdhBcmiUSo6ijwfYmfZYsKRxboQMPh3R4kUhXRVdtSXFXMheka4Rc4P2",
  );
  mocks.connection.confirmTransaction.mockResolvedValue({
    value: { err: null },
  });
  mocks.connection.getLatestBlockhash.mockResolvedValue({
    blockhash: "fresh-blockhash",
    lastValidBlockHeight: 100,
  });
  mocks.connection.getSignatureStatuses.mockResolvedValue({ value: [null] });
  sessionStorage.clear();
});

afterEach(() => vi.restoreAllMocks());

describe("useIntentPayment", () => {
  // Regression: a wallet short of USDC (a 150 USDC store fee from a wallet
  // holding 95) was told "That payment attempt can't be continued" and its
  // intent was thrown away, instead of seeing the real balance message.
  describe("a build refused with 400", () => {
    const refuse = (message: string) => {
      mocks.post.mockReset();
      mocks.post.mockRejectedValueOnce({
        response: { status: 400, data: { error: { message } } },
      });
      mocks.get.mockResolvedValue({ data: { status: "created" } });
    };
    const pay = async () => {
      const { result } = renderHook(() => useIntentPayment());
      await act(async () => {
        await result.current.payIntent({
          intentId: "fee-intent",
          walletAddress: "wallet-1",
        });
      });
      return result;
    };

    it("shows the wallet's balance problem and keeps the intent", async () => {
      refuse(
        "Insufficient USDC balance. Order total is ~150.0000, wallet holds 95.5140.",
      );
      const result = await pay();
      expect(result.current.error).toMatch(/Insufficient USDC balance/);
      expect(result.current.staleIntent).toBeNull();
    });

    it("treats a missing token account the same way", async () => {
      refuse("Wallet has no USDC token account -- nothing to pay with.");
      const result = await pay();
      expect(result.current.error).toMatch(/no USDC token account/);
      expect(result.current.staleIntent).toBeNull();
    });

    it("still replaces an attempt the intent itself can't continue", async () => {
      refuse("A transaction was already issued for this payment intent.");
      const result = await pay();
      expect(result.current.staleIntent).toBe("fee-intent");
      expect(result.current.error).toMatch(/can't be continued/);
    });
  });

  it("requires a saved wallet provider before creating an intent transaction", async () => {
    mocks.getStoredWalletId.mockReturnValue(null);
    const { result } = renderHook(() => useIntentPayment());

    let payment;
    await act(async () => {
      payment = await result.current.payIntent({
        intentId: "intent-1",
        walletAddress: "wallet-1",
      });
    });

    expect(payment).toBe(false);
    expect(result.current.error).toMatch(/connect your wallet/i);
    expect(mocks.ensureConnected).not.toHaveBeenCalled();
    expect(mocks.post).not.toHaveBeenCalled();
  });

  it("requires both an intent and an address before payment", async () => {
    const { result } = renderHook(() => useIntentPayment());

    let payment;
    await act(async () => {
      payment = await result.current.payIntent({
        intentId: "intent-1",
        walletAddress: null,
      });
    });

    expect(payment).toBe(false);
    expect(result.current.error).toMatch(/connect your wallet/i);
    expect(mocks.getStoredWalletId).not.toHaveBeenCalled();
  });

  it("clears the saved provider when its active account no longer matches", async () => {
    mocks.ensureConnected.mockRejectedValue(
      new Error("wallet_account_mismatch"),
    );
    const { result } = renderHook(() => useIntentPayment());

    await act(async () => {
      await result.current.payIntent({
        intentId: "intent-1",
        walletAddress: "wallet-1",
      });
    });

    expect(mocks.clearStoredWallet).toHaveBeenCalledOnce();
    expect(result.current.error).toMatch(/active account has changed/i);
    expect(mocks.post).not.toHaveBeenCalled();
  });

  it("does not invite another payment while a sent intent is still unconfirmed", async () => {
    mocks.connection.confirmTransaction.mockRejectedValue(
      new Error("RPC unavailable"),
    );
    mocks.post.mockReset();
    mocks.post
      .mockResolvedValueOnce({ data: { transaction: "dHhy" } })
      .mockResolvedValueOnce({ data: { registered: true } })
      .mockResolvedValueOnce({ data: { success: false } });
    const { result } = renderHook(() => useIntentPayment());

    let payment;
    await act(async () => {
      payment = await result.current.payIntent({
        intentId: "intent-1",
        walletAddress: "wallet-1",
      });
    });

    expect(payment).toBe(false);
    expect(result.current.error).toMatch(/do not pay again yet/i);
    expect(sessionStorage.getItem("wrhse.pending-payment.intent")).toContain(
      "intent-1",
    );
  });

  it("refreshes an expired blockhash before signing and tells the buyer it retried", async () => {
    const signTransaction = vi
      .fn(async (transaction) => transaction)
      .mockRejectedValueOnce(new Error("blockhash not found"));
    mocks.ensureConnected.mockResolvedValue({ signTransaction });
    const { result } = renderHook(() => useIntentPayment());

    let payment;
    await act(async () => {
      payment = await result.current.payIntent({
        intentId: "intent-1",
        walletAddress: "wallet-1",
      });
    });

    expect(payment).toMatchObject({ success: true });
    expect(signTransaction).toHaveBeenCalledTimes(2);
    expect(mocks.showToast).toHaveBeenCalledWith(
      expect.stringMatching(/retrying/i),
      "info",
    );
  });

  it("clears an intent attempt when the chain confirms it failed", async () => {
    mocks.connection.getSignatureStatuses.mockResolvedValue({
      value: [{ err: { InstructionError: [0, "Custom"] } }],
    });
    const { result } = renderHook(() => useIntentPayment());

    let payment;
    await act(async () => {
      payment = await result.current.payIntent({
        intentId: "intent-1",
        walletAddress: "wallet-1",
      });
    });

    expect(payment).toBe(false);
    expect(result.current.error).toMatch(
      /transaction failed on the Solana network/i,
    );
    expect(sessionStorage.getItem("wrhse.pending-payment.intent")).toBeNull();
  });
});
