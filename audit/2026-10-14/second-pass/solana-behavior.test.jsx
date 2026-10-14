// @ts-nocheck
import React from "react";
import { Connection, SendTransactionError } from "@solana/web3.js";
import bs58 from "bs58";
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
  connection: {
    getLatestBlockhash: vi.fn(),
    sendRawTransaction: vi.fn(),
    confirmTransaction: vi.fn(),
    getSignatureStatuses: vi.fn(),
    getBlockHeight: vi.fn(),
    getTransaction: vi.fn(),
  },
}));

vi.mock("../../../src/makePaymentsRequest", () => ({
  makePaymentsRequest: { get: mocks.get, post: mocks.post },
}));
vi.mock("../../../src/createPaymentIntent", () => ({
  createPaymentIntent: mocks.createPaymentIntent,
}));
vi.mock("../../../src/api/storeApi", () => ({ recordOrder: mocks.recordOrder }));
vi.mock("../../../src/lib/solanaConnection", () => ({
  createSolanaConnection: async () => mocks.connection,
}));
vi.mock("../../../src/lib/toastStore", () => ({ showToast: mocks.showToast }));
vi.mock("../../../src/lib/checkoutScan", async (importOriginal) => ({
  ...(await importOriginal()),
  createScanCheckout: async () => ({
    connection: mocks.connection,
    checkout: {
      getPaymentIntent: mocks.getPaymentIntent,
      solanaPayUrl: (id, method) =>
        `solana:https://payments.test/${id}?method=${method}`,
      waitForSolanaPayment: mocks.waitForSolanaPayment,
    },
  }),
  canReplaceCheckoutScan: mocks.canReplaceScan,
}));
vi.mock("../../../src/walletProviders", () => ({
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

import cartReducer, { addToCart } from "../../../src/redux/cartReducer";
import authReducer from "../../../src/redux/authSlice";
import { WALLET_BALANCE_REFRESH_EVENT } from "../../../src/lib/walletBalanceEvents";
import { totalAmount } from "../../../src/lib/orderTotals";
import usePaymentFlow from "../../../src/hooks/usePaymentFlow";

const walletAddress = "wallet-address";
const products = [{ id: 7, title: "Ticket", price: 10, quantity: 1 }];
const customer = { name: "Buyer", email: "buyer@example.com" };

function makeWrapper(
  store = configureStore({
    reducer: { cart: cartReducer, auth: authReducer },
  }),
) {
  return function Wrapper({ children }) {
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

function payArgs() {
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
  Connection.mockImplementation(() => mocks.connection);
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

it("CONFIRMED: uncertain cinema creation discards the durable reservation key on retry", async () => {
  mocks.createPaymentIntent.mockRejectedValueOnce(new Error("provider timed out after holding A1"));
  const view = renderHook(() => usePaymentFlow(), { wrapper: makeWrapper() });
  const args = { ...payArgs(), products: [{ ...products[0], admissionKind: "CINEMA", seatIds: ["A1"] }] };
  await act(async () => view.result.current.pay(args));
  const firstKey = mocks.createPaymentIntent.mock.calls[0][0].idempotencyKey;
  mocks.createPaymentIntent.mockRejectedValueOnce(new Error("CINEMA_SEAT_TAKEN: still held by previous attempt"));
  await act(async () => view.result.current.pay(args));
  expect(mocks.createPaymentIntent.mock.calls[1][0].idempotencyKey).not.toBe(firstKey);
  expect(mocks.connection.sendRawTransaction).not.toHaveBeenCalled();
  view.unmount();
});
