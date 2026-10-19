import React from "react";
import { Connection } from "@solana/web3.js";
import { act, renderHook, waitFor } from "@testing-library/react";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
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
  cancelCheckoutScan: vi.fn(),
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
vi.mock("../api/scanCancelApi", () => ({
  cancelCheckoutScan: mocks.cancelCheckoutScan,
}));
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

import cartReducer from "../redux/cartReducer";
import authReducer from "../redux/authSlice";
import usePaymentFlow from "./usePaymentFlow";
import type { CheckoutInput } from "./payment/types";

const walletAddress = "wallet-address";
const products = [{ id: 7, title: "Ticket", price: 10, quantity: 1 }];
const customer = { name: "Buyer", email: "buyer@example.com" };

function makeWrapper(
  store = configureStore({
    reducer: { cart: cartReducer, auth: authReducer },
  }),
) {
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return <Provider store={store}>{children}</Provider>;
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

function payArgs(): CheckoutInput & { walletAddress: string | null } {
  return {
    products,
    customer,
    detectedCountry: "KE",
    walletAddress,
    paymentMethod: "USDC",
    validationError: null,
  };
}

beforeEach(() => {
  vi.resetAllMocks();
  sessionStorage.clear();
  localStorage.clear();
  vi.mocked(Connection).mockImplementation(
    () => mocks.connection as unknown as Connection,
  );
  vi.spyOn(console, "error").mockImplementation(() => {});
  settlePayment();
  mocks.getPaymentIntent.mockResolvedValue({
    status: "created",
    expiresAt: new Date(Date.now() + 900_000).toISOString(),
  });
  mocks.waitForSolanaPayment.mockResolvedValue({
    signature: "scan-signature",
    walletAddress: "phone-wallet",
    verification: { success: true, totalPaid: 11.76 },
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("usePaymentFlow cancelling a QR", () => {
  it("voids the code at once when the payment service retires it, and starts over with a new intent", async () => {
    mocks.waitForSolanaPayment.mockImplementation(() => new Promise(() => {}));
    mocks.cancelCheckoutScan.mockResolvedValue({ retired: true });
    const { result } = renderHook(() => usePaymentFlow(), {
      wrapper: makeWrapper(),
    });
    await act(async () => {
      void result.current.scanPay(payArgs());
    });
    await waitFor(() => expect(result.current.scan).toBeTruthy());
    await act(async () =>
      expect(await result.current.cancelScanPayment()).toBe(true),
    );
    expect(mocks.cancelCheckoutScan).toHaveBeenCalledOnce();
    expect(result.current.scan).toBeNull();
    expect(result.current.hasPendingScan()).toBe(false);
  });

  it("keeps the code payable when the payment service refuses", async () => {
    mocks.waitForSolanaPayment.mockImplementation(() => new Promise(() => {}));
    mocks.cancelCheckoutScan.mockResolvedValue({
      retired: false,
      reason: "signed-attempt",
    });
    const { result } = renderHook(() => usePaymentFlow(), {
      wrapper: makeWrapper(),
    });
    await act(async () => {
      void result.current.scanPay(payArgs());
    });
    await waitFor(() => expect(result.current.scan).toBeTruthy());
    await act(async () =>
      expect(await result.current.cancelScanPayment()).toBe(false),
    );
    expect(result.current.scan).toBeTruthy();
    expect(result.current.hasPendingScan()).toBe(true);
  });
});
