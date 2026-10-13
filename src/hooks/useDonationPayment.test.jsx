// @ts-nocheck
import { act, renderHook, waitFor } from "@testing-library/react";
import { Connection } from "@solana/web3.js";
import { describe, expect, it, beforeEach, afterEach, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createPaymentIntent: vi.fn(),
  get: vi.fn(),
  post: vi.fn(),
  recordOrder: vi.fn(),
  ensureConnected: vi.fn(),
  getStoredWalletId: vi.fn(),
  showToast: vi.fn(),
  transaction: vi.fn(),
  scanIntent: vi.fn(),
  scanWait: vi.fn(),
  connection: {
    getLatestBlockhash: vi.fn(),
    sendRawTransaction: vi.fn(),
    confirmTransaction: vi.fn(),
  },
}));

vi.mock("../makePaymentsRequest", () => ({
  makePaymentsRequest: { get: mocks.get, post: mocks.post },
}));
vi.mock("../createPaymentIntent", () => ({
  createPaymentIntent: mocks.createPaymentIntent,
}));
vi.mock("../api/storeApi", () => ({ recordOrder: mocks.recordOrder }));
vi.mock("../lib/checkoutScan", async (original) => ({
  ...(await original()),
  createScanCheckout: vi.fn(async () => ({
    checkout: {
      getPaymentIntent: mocks.scanIntent,
      waitForSolanaPayment: mocks.scanWait,
      solanaPayUrl: () => "solana:donation-request",
    },
  })),
}));
vi.mock("../lib/toastStore", () => ({ showToast: mocks.showToast }));
vi.mock("../walletProviders", () => ({
  ensureConnected: mocks.ensureConnected,
  getStoredWalletId: mocks.getStoredWalletId,
  clearStoredWallet: vi.fn(),
}));
vi.mock("@solana/web3.js", () => ({
  Connection: vi.fn(() => mocks.connection),
  Transaction: { from: mocks.transaction },
  // signSendConfirm matches the class; like the real one, its name is "Error".
  SendTransactionError: class SendTransactionError extends Error {},
}));

import useDonationPayment from "./useDonationPayment";
import { paymentScanStorage } from "../lib/paymentScan";

const walletAddress = "donor-wallet";
const store = { id: 4, name: "Community Store" };
const customer = { name: "Donor", email: "donor@example.com" };

function setupPayment() {
  mocks.createPaymentIntent.mockResolvedValue({
    intentId: "donation-intent",
    checkoutToken: "private-checkout-token",
  });
  mocks.get.mockResolvedValue({ data: { eligible: true } });
  mocks.post
    .mockResolvedValueOnce({
      data: { orderId: "donation-order", transaction: "dHhy" },
    })
    .mockResolvedValueOnce({ data: { registered: true } })
    .mockResolvedValueOnce({ data: { success: true } });
  mocks.recordOrder.mockResolvedValue({});
  mocks.getStoredWalletId.mockReturnValue("phantom");
  mocks.ensureConnected.mockResolvedValue({
    signTransaction: vi.fn(async (transaction) => transaction),
  });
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
}

function makeProps(validateForm = () => null) {
  return {
    store,
    amount: 12.5,
    customer,
    detectedCountry: "KE",
    validateForm,
  };
}

beforeEach(() => {
  vi.resetAllMocks();
  Connection.mockImplementation(function () {
    return mocks.connection;
  });
  vi.spyOn(console, "error").mockImplementation(() => {});
  setupPayment();
  mocks.scanIntent.mockResolvedValue({
    status: "created",
    total: 12.5,
    expiresAt: new Date(Date.now() + 60_000).toISOString(),
  });
  mocks.scanWait.mockResolvedValue({
    signature: "phone-signature",
    walletAddress: "phone-wallet",
    verification: { success: true },
  });
});

afterEach(() => vi.restoreAllMocks());

describe("useDonationPayment", () => {
  it("recovers the original donation snapshot after reopening with different form values", async () => {
    paymentScanStorage("donation:4").save({
      intentId: "original-intent",
      paymentMethod: "USDC",
      totalUsdc: 25,
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
      payload: {
        intentId: "original-intent",
        checkoutToken: "original-token",
        externalOrderId: "original-intent",
        type: "donation",
        storeId: 4,
        amountUsdc: 25,
        paymentMethod: "USDC",
        customer: { name: "Original donor", country: "KE" },
      },
    });
    mocks.scanIntent.mockResolvedValue({ status: "completed" });
    const { result } = renderHook(() =>
      useDonationPayment({ ...makeProps(), amount: 10 }),
    );
    await waitFor(() =>
      expect(result.current.txSignature).toBe("phone-signature"),
    );
    expect(result.current.paidAmount).toBe(25);
    expect(mocks.recordOrder).toHaveBeenCalledWith(
      expect.objectContaining({
        intentId: "original-intent",
        checkoutToken: "original-token",
        amountUsdc: 25,
        customer: { name: "Original donor", country: "KE" },
      }),
    );
    expect(mocks.createPaymentIntent).not.toHaveBeenCalled();
  });

  it("creates a donation QR without a wallet and records the wallet that scanned it", async () => {
    const { result } = renderHook(() => useDonationPayment(makeProps()));
    await act(async () => {
      await result.current.scanPay();
    });
    await waitFor(() =>
      expect(mocks.recordOrder).toHaveBeenCalledWith(
        expect.objectContaining({
          type: "donation",
          storeId: 4,
          amountUsdc: 12.5,
          checkoutToken: "private-checkout-token",
          externalOrderId: "donation-intent",
          walletAddress: "phone-wallet",
          txSignature: "phone-signature",
          customer: { ...customer, country: "KE" },
        }),
      ),
    );
    expect(mocks.createPaymentIntent).toHaveBeenCalledWith(
      expect.objectContaining({ walletAddress: undefined }),
    );
    expect(mocks.ensureConnected).not.toHaveBeenCalled();
    expect(result.current.txSignature).toBe("phone-signature");
    expect(result.current.paidAmount).toBe(12.5);
  });

  it("blocks a donation QR until the donor details and consent are valid", async () => {
    const { result } = renderHook(() =>
      useDonationPayment(
        makeProps(() => "Please confirm the donation is final."),
      ),
    );
    await act(async () => {
      await result.current.scanPay();
    });
    expect(mocks.createPaymentIntent).not.toHaveBeenCalled();
    expect(result.current.error).toBe("Please confirm the donation is final.");
  });

  it("asks for a new intent when the donor cancels approval and switches wallets", async () => {
    const cancelled = Object.assign(new Error("rejected"), { code: 4001 });
    mocks.ensureConnected.mockResolvedValue({
      signTransaction: vi
        .fn(async (transaction) => transaction)
        .mockRejectedValueOnce(cancelled),
    });
    mocks.createPaymentIntent
      .mockResolvedValueOnce({
        intentId: "intent-A",
        checkoutToken: "token-A",
        builtTransaction: { transaction: "dHhyQQ==" },
      })
      .mockResolvedValueOnce({
        intentId: "intent-B",
        checkoutToken: "token-B",
        builtTransaction: { transaction: "dHhyQg==" },
      });
    const { result } = renderHook(() => useDonationPayment(makeProps()));

    await act(async () => {
      await result.current.pay("wallet-A");
    });
    await act(async () => {
      await result.current.pay("wallet-B");
    });

    expect(mocks.createPaymentIntent).toHaveBeenCalledTimes(2);
    expect(
      mocks.createPaymentIntent.mock.calls.map(
        ([input]) => input.walletAddress,
      ),
    ).toEqual(["wallet-A", "wallet-B"]);
    expect(mocks.createPaymentIntent.mock.calls[0][0].idempotencyKey).not.toBe(
      mocks.createPaymentIntent.mock.calls[1][0].idempotencyKey,
    );
  });

  it("starts a fresh intent when the first one expired before its attempt could be registered", async () => {
    const expired = Object.assign(new Error("400"), {
      response: {
        status: 400,
        data: { message: "This checkout has expired or is no longer payable." },
      },
    });
    mocks.get.mockImplementation(async (path) => ({
      data: String(path).includes("/payment-intents/")
        ? { status: "expired" }
        : { eligible: true },
    }));
    mocks.createPaymentIntent
      .mockResolvedValueOnce({
        intentId: "intent-old",
        checkoutToken: "token-old",
        builtTransaction: { orderId: "order-old", transaction: "dHhyQQ==" },
      })
      .mockResolvedValueOnce({
        intentId: "intent-new",
        checkoutToken: "token-new",
        builtTransaction: { orderId: "order-new", transaction: "dHhyQg==" },
      });
    mocks.post.mockReset();
    mocks.post
      .mockRejectedValueOnce(expired)
      .mockResolvedValueOnce({ data: { registered: true } })
      .mockResolvedValueOnce({ data: { success: true } });
    const { result } = renderHook(() => useDonationPayment(makeProps()));

    await act(async () => {
      await result.current.pay(walletAddress);
    });
    expect(result.current.error).toMatch(
      /Press Pay again to start a fresh one/,
    );
    expect(mocks.connection.sendRawTransaction).not.toHaveBeenCalled();

    await act(async () => {
      await result.current.pay(walletAddress);
    });

    expect(mocks.createPaymentIntent).toHaveBeenCalledTimes(2);
    expect(mocks.createPaymentIntent.mock.calls[0][0].idempotencyKey).not.toBe(
      mocks.createPaymentIntent.mock.calls[1][0].idempotencyKey,
    );
    expect(mocks.connection.sendRawTransaction).toHaveBeenCalledTimes(1);
  });

  it("creates, verifies, and records a donation payment", async () => {
    const { result } = renderHook(() => useDonationPayment(makeProps()));

    let success;
    await act(async () => {
      success = await result.current.pay(walletAddress);
    });

    expect(success).toBe(true);
    expect(mocks.createPaymentIntent).toHaveBeenCalledWith(
      expect.objectContaining({
        lineItems: [
          expect.objectContaining({
            type: "donation",
            storeId: store.id,
            unitPriceUsdc: 12.5,
          }),
        ],
      }),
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
    expect(mocks.recordOrder).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "donation",
        amountUsdc: 12.5,
        txSignature:
          "2AXDGYSE4f2sz7tvMMzyHvUfcoJmxudvdhBcmiUSo6ijwfYmfZYsKRxboQMPh3R4kUhXRVdtSXFXMheka4Rc4P2",
      }),
    );
    expect(result.current.txSignature).toBe(
      "2AXDGYSE4f2sz7tvMMzyHvUfcoJmxudvdhBcmiUSo6ijwfYmfZYsKRxboQMPh3R4kUhXRVdtSXFXMheka4Rc4P2",
    );
  });

  it("preserves a paid donation for retry when recording fails", async () => {
    mocks.recordOrder.mockRejectedValue(new Error("recording unavailable"));
    const { result } = renderHook(() => useDonationPayment(makeProps()));

    await act(async () => result.current.pay(walletAddress));
    await waitFor(() => expect(result.current.pendingRecord).not.toBeNull());

    expect(result.current.txSignature).toBe(
      "2AXDGYSE4f2sz7tvMMzyHvUfcoJmxudvdhBcmiUSo6ijwfYmfZYsKRxboQMPh3R4kUhXRVdtSXFXMheka4Rc4P2",
    );
    // The API's settlement consumer records it, so closing is safe.
    expect(result.current.error).toMatch(/recorded automatically/i);
    expect(result.current.error).toMatch(/Do not pay again/);
    expect(result.current.pendingRecord).toEqual(
      expect.objectContaining({
        txSignature:
          "2AXDGYSE4f2sz7tvMMzyHvUfcoJmxudvdhBcmiUSo6ijwfYmfZYsKRxboQMPh3R4kUhXRVdtSXFXMheka4Rc4P2",
        checkoutToken: "private-checkout-token",
      }),
    );
  });

  it("does not start payment when validation fails", async () => {
    const { result } = renderHook(() =>
      useDonationPayment(makeProps(() => "Donation details are incomplete.")),
    );

    let success;
    await act(async () => {
      success = await result.current.pay(walletAddress);
    });

    expect(success).toBe(false);
    expect(result.current.error).toBe("Donation details are incomplete.");
    expect(mocks.ensureConnected).not.toHaveBeenCalled();
  });

  it("stops before payment when checkout access is missing", async () => {
    mocks.createPaymentIntent.mockResolvedValue({ intentId: "legacy-intent" });
    const { result } = renderHook(() => useDonationPayment(makeProps()));
    await act(async () => result.current.pay(walletAddress));
    expect(mocks.post).not.toHaveBeenCalled();
    expect(mocks.connection.sendRawTransaction).not.toHaveBeenCalled();
  });
});
