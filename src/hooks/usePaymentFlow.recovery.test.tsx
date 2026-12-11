import React from "react";
import { act, renderHook, waitFor } from "@testing-library/react";
import { configureStore } from "@reduxjs/toolkit";
import { Provider } from "react-redux";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createPaymentIntent: vi.fn(),
  get: vi.fn(),
  post: vi.fn(),
  recordOrder: vi.fn(),
  ensureConnected: vi.fn(),
  getStoredWalletId: vi.fn(),
  showToast: vi.fn(),
  transaction: vi.fn(),
  waitForSolanaPayment: vi.fn(),
  getPaymentIntent: vi.fn(),
  canReplaceScan: vi.fn(),
  connection: {
    getLatestBlockhash: vi.fn(),
    sendRawTransaction: vi.fn(),
    confirmTransaction: vi.fn(),
    getSignatureStatuses: vi.fn(),
    getBlockHeight: vi.fn(),
    getTransaction: vi.fn(),
  },
}));

vi.mock("../makePaymentsRequest", () => ({
  makePaymentsRequest: { get: mocks.get, post: mocks.post },
}));
vi.mock("../createPaymentIntent", () => ({
  createPaymentIntent: mocks.createPaymentIntent,
}));
vi.mock("../api/storeApi", () => ({ recordOrder: mocks.recordOrder }));
vi.mock("../lib/solanaConnection", () => ({
  createSolanaConnection: async () => mocks.connection,
}));
vi.mock("../lib/toastStore", () => ({ showToast: mocks.showToast }));
vi.mock("../lib/checkoutScan", async (importOriginal) => ({
  ...(await importOriginal()),
  createScanCheckout: async () => ({
    connection: mocks.connection,
    checkout: {
      getPaymentIntent: mocks.getPaymentIntent,
      solanaPayUrl: (id: string, method: string) =>
        `solana:https://payments.test/${id}?method=${method}`,
      waitForSolanaPayment: mocks.waitForSolanaPayment,
    },
  }),
  canReplaceCheckoutScan: mocks.canReplaceScan,
}));
vi.mock("../walletProviders", () => ({
  ensureConnected: mocks.ensureConnected,
  getStoredWalletId: mocks.getStoredWalletId,
  clearStoredWallet: vi.fn(),
}));
vi.mock("@solana/web3.js", () => ({
  Connection: vi.fn(() => mocks.connection),
  Transaction: { from: mocks.transaction },
  SendTransactionError: class SendTransactionError extends Error {},
}));

import cartReducer from "../redux/cartReducer";
import authReducer from "../redux/authSlice";
import { readPendingPayment } from "../lib/pendingPayment";
import usePaymentFlow from "./usePaymentFlow";

const walletAddress = "wallet-address";
const customer = { name: "Buyer", email: "buyer@example.com" };
const products = [{ id: 7, title: "Ticket", price: 10, quantity: 1 }];

function makeWrapper() {
  const store = configureStore({
    reducer: { cart: cartReducer, auth: authReducer },
  });
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return <Provider store={store}>{children}</Provider>;
  };
}

function payArgs() {
  return {
    products,
    customer,
    detectedCountry: "KE",
    walletAddress,
    paymentMethod: "USDC" as const,
    validationError: null,
  };
}

function settlePayment() {
  mocks.createPaymentIntent.mockResolvedValue({
    intentId: "intent-1",
    checkoutToken: "private-checkout-token",
  });
  mocks.get.mockResolvedValue({ data: { eligible: true } });
  mocks.post
    .mockResolvedValueOnce({
      data: { orderId: "order-1", transaction: "dHhy" },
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
  mocks.connection.getLatestBlockhash.mockResolvedValue({
    blockhash: "fresh",
    lastValidBlockHeight: 100,
  });
  mocks.connection.confirmTransaction.mockResolvedValue({
    value: { err: null },
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  sessionStorage.clear();
  localStorage.clear();
  settlePayment();
  mocks.waitForSolanaPayment.mockResolvedValue({
    signature: "scan-signature",
    walletAddress: "phone-wallet",
    verification: { success: true, totalPaid: 11.76 },
  });
});

afterEach(() => vi.restoreAllMocks());

describe("usePaymentFlow checkout recovery", () => {
  it("records a completed pending payment when checkout remounts", async () => {
    const checkoutOrder = {
      intentId: "paid-intent",
      checkoutToken: "paid-checkout-token",
      orderId: "paid-order",
      date: new Date().toISOString(),
      paymentMethod: "USDC",
      txSignature: "paid-signature",
      walletAddress,
      customer,
      items: [
        {
          productId: 7,
          title: "Ticket",
          eventStage: null,
          quantity: 1,
          unitPriceUsdc: 10,
        },
      ],
      totals: { subtotal: 10, vat: 0, fee: 0, total: 10 },
    };
    sessionStorage.setItem(
      "wrhse.pending-payment.checkout",
      JSON.stringify({
        intentId: "paid-intent",
        signature: "paid-signature",
        walletAddress,
        paymentMethod: "USDC",
        checkoutToken: "paid-checkout-token",
        checkoutOrder,
      }),
    );
    mocks.get.mockResolvedValue({ data: { status: "completed" } });
    const { result } = renderHook(() => usePaymentFlow(), {
      wrapper: makeWrapper(),
    });

    await waitFor(() =>
      expect(result.current.error).toMatch(/previous payment went through/i),
    );
    await waitFor(() =>
      expect(
        sessionStorage.getItem("wrhse.pending-payment.checkout"),
      ).toBeNull(),
    );
    expect(result.current.txSignature).toBe("paid-signature");
    expect(mocks.recordOrder).toHaveBeenCalledWith(
      expect.objectContaining({
        checkoutToken: "paid-checkout-token",
        txSignature: "paid-signature",
      }),
    );
    expect(mocks.recordOrder.mock.calls[0][0]).not.toHaveProperty("hbxRate");
    expect(mocks.connection.sendRawTransaction).not.toHaveBeenCalled();
  });

  it("clears an unresolvable legacy completed payment instead of blocking checkout", async () => {
    sessionStorage.setItem(
      "wrhse.pending-payment.checkout",
      JSON.stringify({
        intentId: "legacy-paid-intent",
        signature: "legacy-paid-signature",
        walletAddress,
        paymentMethod: "USDC",
        checkoutToken: "legacy-checkout-token",
      }),
    );
    mocks.get.mockResolvedValue({ data: { status: "completed" } });

    const { result } = renderHook(() => usePaymentFlow(), {
      wrapper: makeWrapper(),
    });

    await waitFor(() =>
      expect(result.current.error).toMatch(
        /order details could not be restored/i,
      ),
    );
    expect(sessionStorage.getItem("wrhse.pending-payment.checkout")).toBeNull();
    expect(result.current.txSignature).toBeNull();
    expect(mocks.recordOrder).not.toHaveBeenCalled();
    expect(mocks.connection.sendRawTransaction).not.toHaveBeenCalled();
  });

  it("retries saving a confirmed checkout after reload without another payment", async () => {
    const signature =
      "2AXDGYSE4f2sz7tvMMzyHvUfcoJmxudvdhBcmiUSo6ijwfYmfZYsKRxboQMPh3R4kUhXRVdtSXFXMheka4Rc4P2";
    mocks.connection.sendRawTransaction.mockResolvedValue(signature);
    mocks.recordOrder.mockRejectedValueOnce(new Error("order API unavailable"));
    const first = renderHook(() => usePaymentFlow(), {
      wrapper: makeWrapper(),
    });

    await act(async () => first.result.current.pay(payArgs()));
    await waitFor(() =>
      expect(first.result.current.orderRecordFailed).toBe(true),
    );
    expect(readPendingPayment("checkout")?.checkoutOrder).toMatchObject({
      intentId: "intent-1",
      checkoutToken: "private-checkout-token",
      orderId: "order-1",
    });

    first.unmount();
    mocks.get.mockImplementation(async (url: string) => ({
      data: url.includes("/payment-intents/")
        ? { status: "completed" }
        : { eligible: true },
    }));
    mocks.recordOrder.mockResolvedValueOnce({});
    const restored = renderHook(() => usePaymentFlow(), {
      wrapper: makeWrapper(),
    });

    await waitFor(() => expect(mocks.recordOrder).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(readPendingPayment("checkout")).toBeNull());
    expect(mocks.recordOrder).toHaveBeenLastCalledWith(
      expect.objectContaining({
        checkoutToken: "private-checkout-token",
        txSignature: signature,
      }),
    );
    expect(mocks.recordOrder.mock.calls[1][0]).not.toHaveProperty("hbxRate");
    expect(mocks.connection.sendRawTransaction).toHaveBeenCalledTimes(1);
    restored.unmount();
  });
});

describe("usePaymentFlow scan order recovery", () => {
  it("keeps a completed scan recoverable until WRHSE records the order", async () => {
    mocks.recordOrder.mockRejectedValueOnce(new Error("order API unavailable"));
    mocks.getPaymentIntent.mockResolvedValue({
      status: "created",
      expiresAt: new Date(Date.now() + 900_000).toISOString(),
    });
    const first = renderHook(() => usePaymentFlow(), {
      wrapper: makeWrapper(),
    });
    await act(async () => first.result.current.scanPay(payArgs()));
    await waitFor(() =>
      expect(first.result.current.orderRecordFailed).toBe(true),
    );
    expect(first.result.current.hasPendingScan()).toBe(true);
    expect(
      sessionStorage.getItem("wrhse.pending-payment.checkout-scan"),
    ).not.toBeNull();

    first.unmount();
    mocks.getPaymentIntent.mockResolvedValue({ status: "completed" });
    mocks.recordOrder.mockResolvedValue({
      txSignature: "scan-signature",
      walletAddress: "phone-wallet",
    });
    const second = renderHook(() => usePaymentFlow(), {
      wrapper: makeWrapper(),
    });
    await waitFor(() =>
      expect(second.result.current.completedOrder?.txSignature).toBe(
        "scan-signature",
      ),
    );
    await waitFor(() =>
      expect(
        sessionStorage.getItem("wrhse.pending-payment.checkout-scan"),
      ).toBeNull(),
    );
    expect(mocks.waitForSolanaPayment).toHaveBeenCalledOnce();
    second.unmount();
  });
});
