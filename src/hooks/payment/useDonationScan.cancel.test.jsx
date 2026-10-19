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
  cancelCheckoutScan: vi.fn(),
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
vi.mock("../../api/scanCancelApi", () => ({
  cancelCheckoutScan: mocks.cancelCheckoutScan,
}));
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
import { paymentScanStorage } from "../../lib/paymentScan";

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

/** @param {() => string|null} [validateForm] */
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
  mocks.canReplace.mockResolvedValue(false);
});

afterEach(() => vi.restoreAllMocks());

describe("useDonationPayment cancelling a QR", () => {
  const saved = () =>
    paymentScanStorage("donation:4").save({
      intentId: "live-intent",
      paymentMethod: "USDC",
      totalUsdc: 25,
      expiresAt: new Date(Date.now() + 600_000).toISOString(),
      payload: {
        intentId: "live-intent",
        checkoutToken: "live-token",
        externalOrderId: "live-intent",
        type: "donation",
        storeId: 4,
        amountUsdc: 25,
        paymentMethod: "USDC",
        customer: { name: "Donor", email: "d@example.com", country: "KE" },
      },
    });

  it("sends the donation's checkout token and clears the code when retired", async () => {
    saved();
    mocks.scanWait.mockImplementation(() => new Promise(() => {}));
    mocks.cancelCheckoutScan.mockResolvedValue({ retired: true });
    const { result } = renderHook(() => useDonationPayment(makeProps()));
    await waitFor(() =>
      expect(result.current.scan?.intentId).toBe("live-intent"),
    );
    let cancelled;
    await act(async () => {
      cancelled = await result.current.cancelScanPayment();
    });
    expect(cancelled).toBe(true);
    expect(mocks.cancelCheckoutScan).toHaveBeenCalledWith("live-token");
    expect(result.current.scan).toBeNull();
    expect(paymentScanStorage("donation:4").read()).toBeNull();
  });

  it("keeps the code when the payment service will not retire it", async () => {
    saved();
    mocks.scanWait.mockImplementation(() => new Promise(() => {}));
    mocks.cancelCheckoutScan.mockResolvedValue({
      retired: false,
      reason: "transaction-window",
    });
    const { result } = renderHook(() => useDonationPayment(makeProps()));
    await waitFor(() =>
      expect(result.current.scan?.intentId).toBe("live-intent"),
    );
    await act(async () => {
      expect(await result.current.cancelScanPayment()).toBe(false);
    });
    expect(result.current.scan?.intentId).toBe("live-intent");
    expect(paymentScanStorage("donation:4").read()).not.toBeNull();
  });
});
