import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, beforeEach, afterEach, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  post: vi.fn(),
  ensureConnected: vi.fn(),
  getStoredWalletId: vi.fn(),
  showToast: vi.fn(),
  transaction: vi.fn(),
  Connection: vi.fn(),
  connection: {
    getLatestBlockhash: vi.fn(),
    sendRawTransaction: vi.fn(),
    confirmTransaction: vi.fn(),
  },
}));

vi.mock("../makePaymentsRequest", () => ({
  makePaymentsRequest: { post: mocks.post },
}));
vi.mock("../lib/toastStore", () => ({ showToast: mocks.showToast }));
vi.mock("../walletProviders", () => ({
  ensureConnected: mocks.ensureConnected,
  getStoredWalletId: mocks.getStoredWalletId,
  clearStoredWallet: vi.fn(),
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
  mocks.Connection.mockImplementation(() => mocks.connection);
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
  sessionStorage.clear();
});

afterEach(() => vi.restoreAllMocks());

describe("useIntentPayment", () => {
  it("builds, broadcasts, and verifies an intent payment", async () => {
    const { result } = renderHook(() => useIntentPayment());

    let payment;
    await act(async () => {
      payment = await result.current.payIntent({
        intentId: "intent-1",
        walletAddress: "wallet-1",
        paymentMethod: "USDC",
      });
    });

    expect(payment).toEqual({
      success: true,
      signature:
        "2AXDGYSE4f2sz7tvMMzyHvUfcoJmxudvdhBcmiUSo6ijwfYmfZYsKRxboQMPh3R4kUhXRVdtSXFXMheka4Rc4P2",
    });
    expect(mocks.post).toHaveBeenNthCalledWith(
      1,
      "/webthree/build-payment-transaction",
      expect.objectContaining({ intentId: "intent-1", feeMode: "buyer" }),
    );
    expect(mocks.post).toHaveBeenNthCalledWith(
      2,
      "/webthree/register-payment-attempt",
      expect.objectContaining({
        signature:
          "2AXDGYSE4f2sz7tvMMzyHvUfcoJmxudvdhBcmiUSo6ijwfYmfZYsKRxboQMPh3R4kUhXRVdtSXFXMheka4Rc4P2",
        blockhash: "fresh-blockhash",
        lastValidBlockHeight: 100,
      }),
    );
    expect(mocks.post).toHaveBeenNthCalledWith(
      3,
      "/webthree/verify-payment",
      expect.objectContaining({
        signature:
          "2AXDGYSE4f2sz7tvMMzyHvUfcoJmxudvdhBcmiUSo6ijwfYmfZYsKRxboQMPh3R4kUhXRVdtSXFXMheka4Rc4P2",
      }),
    );
  });

  it("does not broadcast when IVANA cannot register the signed attempt", async () => {
    mocks.post.mockReset();
    mocks.post
      .mockResolvedValueOnce({ data: { transaction: "dHhy" } })
      .mockRejectedValueOnce(new Error("Attempt registration unavailable"));
    const { result } = renderHook(() => useIntentPayment());

    await act(async () => {
      await result.current.payIntent({
        intentId: "intent-1",
        walletAddress: "buyer-wallet",
        paymentMethod: "USDC",
      });
    });

    expect(mocks.connection.sendRawTransaction).not.toHaveBeenCalled();
    expect(result.current.error).toMatch(/could not verify eligibility/i);
  });

  it("does not retry a non-blockhash transaction rejection", async () => {
    mocks.connection.sendRawTransaction.mockRejectedValue(
      new Error("insufficient funds"),
    );
    const { result } = renderHook(() => useIntentPayment());

    let payment;
    await act(async () => {
      payment = await result.current.payIntent({
        intentId: "intent-1",
        walletAddress: "wallet-1",
      });
    });

    expect(payment).toBe(false);
    expect(mocks.connection.sendRawTransaction).toHaveBeenCalledTimes(1);
    expect(mocks.connection.getLatestBlockhash).toHaveBeenCalledTimes(1);
    expect(result.current.error).toBeTruthy();
  });
});
