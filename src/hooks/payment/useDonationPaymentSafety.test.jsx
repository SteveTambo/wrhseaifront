import { act, renderHook } from "@testing-library/react";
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

describe("useDonationPayment", () => {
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

  it("requires a saved wallet provider before creating a donation intent", async () => {
    mocks.getStoredWalletId.mockReturnValue(null);
    const { result } = renderHook(() => useDonationPayment(makeProps()));

    let success;
    await act(async () => {
      success = await result.current.pay(walletAddress);
    });

    expect(success).toBe(false);
    expect(result.current.error).toMatch(/connect your wallet/i);
    expect(mocks.createPaymentIntent).not.toHaveBeenCalled();
    expect(mocks.ensureConnected).not.toHaveBeenCalled();
  });

  it("requires an address when paying from a connected wallet", async () => {
    const { result } = renderHook(() => useDonationPayment(makeProps()));

    let success;
    await act(async () => {
      success = await result.current.pay(null);
    });

    expect(success).toBe(false);
    expect(result.current.error).toMatch(/connect your wallet/i);
    expect(mocks.ensureConnected).not.toHaveBeenCalled();
  });

  it.each([
    [
      "account mismatch",
      "wallet_account_mismatch",
      /active account has changed/i,
    ],
    ["missing extension", "wallet_not_installed", /connect your wallet/i],
  ])(
    "clears the selected wallet after a %s",
    async (_name, message, expected) => {
      mocks.ensureConnected.mockRejectedValue(new Error(message));
      const { result } = renderHook(() => useDonationPayment(makeProps()));

      let success;
      await act(async () => {
        success = await result.current.pay(walletAddress);
      });

      expect(success).toBe(false);
      expect(mocks.clearStoredWallet).toHaveBeenCalledOnce();
      expect(result.current.error).toMatch(expected);
      expect(mocks.createPaymentIntent).not.toHaveBeenCalled();
    },
  );
});

describe("useDonationPayment recovery safety", () => {
  it("stops before signing if the payment service omits the order reference", async () => {
    mocks.post.mockReset();
    mocks.post.mockResolvedValueOnce({
      data: { transaction: "dHhy" },
    });
    const { result } = renderHook(() => useDonationPayment(makeProps()));

    let success;
    await act(async () => {
      success = await result.current.pay(walletAddress);
    });

    expect(success).toBe(false);
    expect(result.current.error).toMatch(/payment failed/i);
    expect(mocks.connection.sendRawTransaction).not.toHaveBeenCalled();
    expect(mocks.post).toHaveBeenCalledTimes(1);
  });

  it.each([
    [
      "user rejection",
      Object.assign(new Error("rejected"), { code: 4001 }),
      /cancelled/i,
    ],
    [
      "wallet signing failure",
      new Error("wallet unavailable"),
      /could not sign/i,
    ],
    [
      "expired blockhash",
      new Error("blockhash not found"),
      /approval took too long/i,
    ],
  ])(
    "reports %s without broadcasting",
    async (_caseName, signingError, message) => {
      const signTransaction = vi.fn().mockRejectedValue(signingError);
      mocks.ensureConnected.mockResolvedValue({ signTransaction });
      const { result } = renderHook(() => useDonationPayment(makeProps()));

      let success;
      await act(async () => {
        success = await result.current.pay(walletAddress);
      });

      expect(success).toBe(false);
      expect(result.current.error).toMatch(message);
      expect(mocks.connection.sendRawTransaction).not.toHaveBeenCalled();
      expect(signTransaction).toHaveBeenCalledTimes(
        signingError.message === "blockhash not found" ? 3 : 1,
      );
    },
  );

  it("clears a failed on-chain donation attempt and reports that it did not complete", async () => {
    mocks.connection.confirmTransaction.mockResolvedValue({
      value: { err: { InstructionError: [0, "Custom"] } },
    });
    const { result } = renderHook(() => useDonationPayment(makeProps()));

    let success;
    await act(async () => {
      success = await result.current.pay(walletAddress);
    });

    expect(success).toBe(false);
    expect(result.current.error).toMatch(
      /transaction failed on the Solana network/i,
    );
    expect(sessionStorage.getItem("wrhse.pending-payment.donation")).toBeNull();
  });

  it("clears the saved attempt when the RPC definitively rejects broadcast", async () => {
    mocks.connection.sendRawTransaction.mockRejectedValue(
      new Error("insufficient funds"),
    );
    const { result } = renderHook(() => useDonationPayment(makeProps()));

    let success;
    await act(async () => {
      success = await result.current.pay(walletAddress);
    });

    expect(success).toBe(false);
    expect(result.current.error).toBeTruthy();
    expect(sessionStorage.getItem("wrhse.pending-payment.donation")).toBeNull();
  });

  it("does not allow another donation when server verification throws after broadcast", async () => {
    mocks.post.mockReset();
    mocks.post
      .mockResolvedValueOnce({
        data: { orderId: "donation-order", transaction: "dHhy" },
      })
      .mockResolvedValueOnce({ data: { registered: true } })
      .mockRejectedValue(new Error("verification unavailable"));
    const { result } = renderHook(() => useDonationPayment(makeProps()));

    let success;
    await act(async () => {
      success = await result.current.pay(walletAddress);
    });

    expect(success).toBe(false);
    expect(result.current.error).toMatch(/do not pay again yet/i);
    expect(sessionStorage.getItem("wrhse.pending-payment.donation")).toContain(
      "donation-intent",
    );
    expect(mocks.recordOrder).not.toHaveBeenCalled();
  });

  it("keeps a broadcast donation pending when confirmation and verification are inconclusive", async () => {
    mocks.connection.confirmTransaction.mockRejectedValue(
      new Error("RPC unavailable"),
    );
    mocks.post.mockReset();
    mocks.post
      .mockResolvedValueOnce({
        data: { orderId: "donation-order", transaction: "dHhy" },
      })
      .mockResolvedValueOnce({ data: { registered: true } })
      .mockResolvedValueOnce({ data: { success: false } });
    const { result } = renderHook(() => useDonationPayment(makeProps()));

    let success;
    await act(async () => {
      success = await result.current.pay(walletAddress);
    });

    expect(success).toBe(false);
    expect(result.current.error).toMatch(/do not pay again yet/i);
    expect(sessionStorage.getItem("wrhse.pending-payment.donation")).toContain(
      "donation-intent",
    );
    expect(mocks.recordOrder).not.toHaveBeenCalled();
  });
});
