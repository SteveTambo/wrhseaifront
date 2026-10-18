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
  clearStoredWallet: vi.fn(),
  showToast: vi.fn(),
  transaction: vi.fn(),
  scanIntent: vi.fn(),
  scanWait: vi.fn(),
  canReplace: vi.fn(),
  connection: {
    getLatestBlockhash: vi.fn(),
    getSignatureStatuses: vi.fn(),
    sendRawTransaction: vi.fn(),
    confirmTransaction: vi.fn(),
  },
}));

vi.mock("../../makePaymentsRequest", () => ({
  makePaymentsRequest: { get: mocks.get, post: mocks.post },
}));
vi.mock("../../createPaymentIntent", () => ({
  createPaymentIntent: mocks.createPaymentIntent,
}));
vi.mock("../../api/storeApi", () => ({ recordOrder: mocks.recordOrder }));
vi.mock("../../lib/checkoutScan", async (original) => ({
  ...(await original()),
  canReplaceCheckoutScan: mocks.canReplace,
  createScanCheckout: vi.fn(async () => ({
    checkout: {
      getPaymentIntent: mocks.scanIntent,
      waitForSolanaPayment: mocks.scanWait,
      solanaPayUrl: () => "solana:donation-request",
    },
  })),
}));
vi.mock("../../lib/toastStore", () => ({ showToast: mocks.showToast }));
vi.mock("../../walletProviders", () => ({
  ensureConnected: mocks.ensureConnected,
  getStoredWalletId: mocks.getStoredWalletId,
  clearStoredWallet: mocks.clearStoredWallet,
}));
vi.mock("@solana/web3.js", () => ({
  Connection: vi.fn(() => mocks.connection),
  Transaction: { from: mocks.transaction },
  // signSendConfirm matches the class; like the real one, its name is "Error".
  SendTransactionError: class SendTransactionError extends Error {},
}));

import useDonationPayment from "./useDonationPayment";

type DonationPayload = Parameters<
  ReturnType<typeof useDonationPayment>["recordDonation"]
>[0];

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
  mocks.connection.getSignatureStatuses.mockResolvedValue({ value: [null] });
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
  vi.mocked(Connection).mockImplementation(function () {
    // The mock stands in for the Connection methods the hook uses.
    return mocks.connection as unknown as Connection;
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
  mocks.canReplace.mockResolvedValue(false);
});

afterEach(() => vi.restoreAllMocks());

describe("useDonationPayment", () => {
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

  it("verifies and records a donation when retrying its saved order payload", async () => {
    const payload: DonationPayload = {
      intentId: "donation-intent",
      checkoutToken: "private-checkout-token",
      externalOrderId: "donation-order",
      type: "donation",
      storeId: 4,
      amountUsdc: 12.5,
      paymentMethod: "USDC",
      walletAddress,
      txSignature: "saved-signature",
      customer: { ...customer, country: "KE" },
    };
    mocks.post.mockReset().mockResolvedValue({ data: { success: true } });
    const { result } = renderHook(() => useDonationPayment(makeProps()));

    let saved;
    await act(async () => {
      saved = await result.current.recordDonation(payload);
    });

    expect(saved).toBe(true);
    expect(mocks.recordOrder).toHaveBeenCalledWith(payload);
    expect(result.current.paidAmount).toBe(12.5);
    expect(result.current.txSignature).toBe("saved-signature");
    expect(result.current.pendingRecord).toBeNull();
  });

  it("retains the donation payload when settlement is still pending", async () => {
    const payload: DonationPayload = {
      intentId: "donation-intent",
      checkoutToken: "private-checkout-token",
      externalOrderId: "donation-order",
      type: "donation",
      storeId: 4,
      amountUsdc: 12.5,
      paymentMethod: "USDC",
      walletAddress,
      txSignature: "saved-signature",
      customer: { ...customer, country: "KE" },
    };
    mocks.post.mockReset().mockResolvedValue({ data: { success: false } });
    const { result } = renderHook(() => useDonationPayment(makeProps()));

    let saved;
    await act(async () => {
      saved = await result.current.recordDonation(payload);
    });

    expect(saved).toBe(false);
    expect(mocks.recordOrder).not.toHaveBeenCalled();
    expect(result.current.pendingRecord).toEqual(payload);
    expect(result.current.txSignature).toBe("saved-signature");
    expect(result.current.error).toMatch(/Do not pay again/i);
  });
});
