import { act, renderHook, waitFor } from "@testing-library/react";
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
  it("builds again when the currency changes after a cancelled attempt on the same intent", async () => {
    const cancelled = Object.assign(new Error("rejected"), { code: 4001 });
    const signTransaction = vi
      .fn(async (transaction) => transaction)
      .mockRejectedValueOnce(cancelled);
    mocks.ensureConnected.mockResolvedValue({ signTransaction });
    mocks.post.mockReset();
    mocks.post
      .mockResolvedValueOnce({ data: { transaction: "dHhy" } }) // USDC build
      .mockResolvedValueOnce({ data: { transaction: "dHhy" } }) // HBX build
      .mockResolvedValueOnce({ data: { registered: true } })
      .mockResolvedValueOnce({ data: { success: true } });
    const { result } = renderHook(() => useIntentPayment());

    await act(async () => {
      await result.current.payIntent({
        intentId: "intent-1",
        walletAddress: "wallet-1",
        paymentMethod: "USDC",
      });
    });
    expect(result.current.error).toBe("Transaction cancelled.");

    let payment;
    await act(async () => {
      payment = await result.current.payIntent({
        intentId: "intent-1",
        walletAddress: "wallet-1",
        paymentMethod: "HBX",
      });
    });

    expect(payment).toMatchObject({ success: true });
    const builds = mocks.post.mock.calls.filter(
      ([path]) => path === "/webthree/build-payment-transaction",
    );
    expect(builds.map(([, body]) => body.paymentMethod)).toEqual([
      "USDC",
      "HBX",
    ]);
  });

  it("reuses the build when nothing changed after a cancelled attempt", async () => {
    const cancelled = Object.assign(new Error("rejected"), { code: 4001 });
    mocks.ensureConnected.mockResolvedValue({
      signTransaction: vi
        .fn(async (transaction) => transaction)
        .mockRejectedValueOnce(cancelled),
    });
    mocks.post.mockReset();
    mocks.post
      .mockResolvedValueOnce({ data: { transaction: "dHhy" } })
      .mockResolvedValueOnce({ data: { registered: true } })
      .mockResolvedValueOnce({ data: { success: true } });
    const { result } = renderHook(() => useIntentPayment());
    const input = {
      intentId: "intent-1",
      walletAddress: "wallet-1",
      paymentMethod: "USDC" as const,
    };

    await act(async () => {
      await result.current.payIntent(input);
    });
    await act(async () => {
      await result.current.payIntent(input);
    });

    const builds = mocks.post.mock.calls.filter(
      ([path]) => path === "/webthree/build-payment-transaction",
    );
    expect(builds).toHaveLength(1);
  });
});

describe("useIntentPayment recovery and stale intents", () => {
  it("reports a payment found completed on a later check, with what it paid for", async () => {
    sessionStorage.setItem(
      "wrhse.pending-payment.intent",
      JSON.stringify({
        intentId: "intent-7",
        signature: "sig-7",
        walletAddress: "wallet-1",
        paymentMethod: "USDC",
      }),
    );
    mocks.recover.mockResolvedValue("completed");
    const { result } = renderHook(() => useIntentPayment());

    await waitFor(() =>
      expect(result.current.recovered).toEqual({
        intentId: "intent-7",
        txSignature: "sig-7",
      }),
    );
  });

  it("saves the fee for its owner when a later check finds the payment completed", async () => {
    sessionStorage.setItem(
      "wrhse.pending-payment.intent",
      JSON.stringify({
        owner: "u1:shop",
        intentId: "intent-7",
        signature: "sig-7",
        walletAddress: "wallet-1",
        paymentMethod: "USDC",
      }),
    );
    mocks.recover.mockResolvedValue("completed");
    renderHook(() => useIntentPayment({ owner: "u1:shop" }));

    await waitFor(() =>
      expect(
        JSON.parse(
          sessionStorage.getItem("wrhse.paid-publication-fee.u1:shop") ??
            "null",
        ),
      ).toEqual({ intentId: "intent-7", txSignature: "sig-7" }),
    );
  });

  it("does not check another account's saved attempt", async () => {
    sessionStorage.setItem(
      "wrhse.pending-payment.intent",
      JSON.stringify({ owner: "u1:shop", intentId: "i", signature: "s" }),
    );
    const { result } = renderHook(() => useIntentPayment({ owner: "u2:shop" }));

    await act(async () => {});
    expect(mocks.recover).not.toHaveBeenCalled();
    expect(result.current.recovered).toBeNull();
  });

  it("flags an unpaid intent whose build the service refuses to repeat", async () => {
    mocks.post.mockReset();
    mocks.post.mockRejectedValueOnce(
      Object.assign(new Error("400"), {
        response: { status: 400, data: { message: "already issued" } },
      }),
    );
    mocks.get.mockResolvedValue({ data: { status: "created" } });
    const { result } = renderHook(() => useIntentPayment());

    await act(async () => {
      await result.current.payIntent({
        intentId: "intent-1",
        walletAddress: "wallet-1",
      });
    });

    expect(result.current.staleIntent).toBe("intent-1");
    expect(result.current.error).toMatch(/Press Pay again/);
  });

  it("flags an unpaid intent whose attempt the service refuses to register", async () => {
    mocks.post.mockReset();
    mocks.post
      .mockResolvedValueOnce({ data: { transaction: "dHhy" } })
      .mockRejectedValueOnce(
        Object.assign(new Error("400"), {
          response: {
            status: 400,
            data: {
              message: "This checkout has expired or is no longer payable.",
            },
          },
        }),
      );
    mocks.get.mockResolvedValue({ data: { status: "expired" } });
    const { result } = renderHook(() => useIntentPayment());

    await act(async () => {
      await result.current.payIntent({
        intentId: "intent-1",
        walletAddress: "wallet-1",
      });
    });

    expect(mocks.connection.sendRawTransaction).not.toHaveBeenCalled();
    expect(result.current.staleIntent).toBe("intent-1");
    expect(result.current.error).toMatch(/Press Pay again/);
  });

  it("keeps an intent that may already be paid when the build is refused", async () => {
    mocks.post.mockReset();
    mocks.post.mockRejectedValueOnce(
      Object.assign(new Error("400"), {
        response: { status: 400, data: { message: "already used" } },
      }),
    );
    mocks.get.mockResolvedValue({ data: { status: "completed" } });
    const { result } = renderHook(() => useIntentPayment());

    await act(async () => {
      await result.current.payIntent({
        intentId: "intent-1",
        walletAddress: "wallet-1",
      });
    });

    expect(result.current.staleIntent).toBeNull();
  });
});
