import React from "react";
import { Connection, SendTransactionError } from "@solana/web3.js";
// The mock class forwards its first argument to Error, so tests pass a message.
const SendError = SendTransactionError as unknown as new (
  message: string,
) => Error;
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
  // signSendConfirm matches the class; like the real one, its name is "Error".
  SendTransactionError: class SendTransactionError extends Error {},
}));

import cartReducer, { addToCart } from "../redux/cartReducer";
import authReducer from "../redux/authSlice";
import { WALLET_BALANCE_REFRESH_EVENT } from "../lib/walletBalanceEvents";
import { readPendingPayment } from "../lib/pendingPayment";
import { totalAmount } from "../lib/orderTotals";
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

describe("usePaymentFlow scan checkout", () => {
  it("does not expose a QR when browser storage cannot preserve it across reloads", async () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("storage blocked");
    });
    const { result } = renderHook(() => usePaymentFlow(), {
      wrapper: makeWrapper(),
    });
    await act(async () => result.current.scanPay(payArgs()));
    expect(result.current.error).toMatch(/session storage/);
    expect(result.current.scan).toBeNull();
    expect(mocks.waitForSolanaPayment).not.toHaveBeenCalled();
  });
  it.each(["USDC", "HBX"] as const)(
    "records a %s phone payment without connecting or building for a desktop wallet",
    async (paymentMethod) => {
      const { result } = renderHook(() => usePaymentFlow(), {
        wrapper: makeWrapper(),
      });
      await act(async () =>
        result.current.scanPay({
          ...payArgs(),
          walletAddress: null,
          paymentMethod,
        }),
      );
      expect(mocks.createPaymentIntent).toHaveBeenCalledWith(
        expect.objectContaining({ walletAddress: undefined, paymentMethod }),
      );
      expect(mocks.ensureConnected).not.toHaveBeenCalled();
      expect(mocks.post).not.toHaveBeenCalled();
      expect(mocks.recordOrder).toHaveBeenCalledWith(
        expect.objectContaining({
          checkoutToken: "private-checkout-token",
          externalOrderId: "intent-1",
          txSignature: "scan-signature",
          walletAddress: "phone-wallet",
          paymentMethod,
        }),
      );
      expect(result.current.completedOrder?.paidAmount).toBe(11.76);
      expect(
        sessionStorage.getItem("wrhse.pending-payment.checkout-scan"),
      ).toBeNull();
    },
  );

  it("sizes the QR countdown from the create response, with no extra intent lookup", async () => {
    const expiresAt = new Date(Date.now() + 600_000).toISOString();
    mocks.createPaymentIntent.mockResolvedValue({
      intentId: "intent-1",
      checkoutToken: "private-checkout-token",
      expiresAt,
    });
    const { result } = renderHook(() => usePaymentFlow(), {
      wrapper: makeWrapper(),
    });
    await act(async () => result.current.scanPay(payArgs()));
    await waitFor(() => expect(mocks.waitForSolanaPayment).toHaveBeenCalled());
    expect(mocks.waitForSolanaPayment).toHaveBeenCalledWith(
      expect.objectContaining({ intentId: "intent-1" }),
    );
    // One read, for the "already paid?" check. The expiry fallback would
    // have made it two.
    expect(mocks.getPaymentIntent).toHaveBeenCalledTimes(1);
  });
  it("does not generate a QR until customer validation succeeds", async () => {
    const { result } = renderHook(() => usePaymentFlow(), {
      wrapper: makeWrapper(),
    });
    await act(async () =>
      result.current.scanPay({
        ...payArgs(),
        validationError: "Please accept the terms.",
      }),
    );
    expect(result.current.error).toBe("Please accept the terms.");
    expect(mocks.createPaymentIntent).not.toHaveBeenCalled();
    expect(mocks.waitForSolanaPayment).not.toHaveBeenCalled();
  });

  it("returns to review when the server reprices the cart", async () => {
    mocks.createPaymentIntent.mockResolvedValue({
      intentId: "intent-1",
      checkoutToken: "token",
      breakdown: { total: 100 },
    });
    const onQuoteChanged = vi.fn();
    const { result } = renderHook(() => usePaymentFlow(), {
      wrapper: makeWrapper(),
    });
    await act(async () =>
      result.current.scanPay({ ...payArgs(), onQuoteChanged }),
    );
    expect(onQuoteChanged).toHaveBeenCalledOnce();
    expect(mocks.waitForSolanaPayment).not.toHaveBeenCalled();
    expect(result.current.scan).toBeNull();
  });

  it.each(["TIMEOUT", "SOLANA_TRANSACTION_FAILED"])(
    "keeps a %s scan protected until it is safe to replace",
    async (code) => {
      mocks.waitForSolanaPayment.mockRejectedValue(
        Object.assign(new Error(code), { code }),
      );
      const { result } = renderHook(() => usePaymentFlow(), {
        wrapper: makeWrapper(),
      });
      await act(async () => result.current.scanPay(payArgs()));
      expect(result.current.loading).toBe(false);
      expect(result.current.scanWaiting).toBe(false);
      expect(result.current.completedOrder).toBeNull();
      expect(
        sessionStorage.getItem("wrhse.pending-payment.checkout-scan"),
      ).not.toBeNull();
      await act(async () => expect(await result.current.newScan()).toBe(false));
      expect(mocks.createPaymentIntent).toHaveBeenCalledOnce();
    },
  );

  it("rejects an SDK result that has not verified the payment", async () => {
    mocks.waitForSolanaPayment.mockResolvedValue({
      signature: "sig",
      walletAddress: "phone",
      verification: { success: false },
    });
    const { result } = renderHook(() => usePaymentFlow(), {
      wrapper: makeWrapper(),
    });
    await act(async () => result.current.scanPay(payArgs()));
    expect(mocks.recordOrder).not.toHaveBeenCalled();
    expect(result.current.completedOrder).toBeNull();
    expect(result.current.hasPendingScan()).toBe(true);
  });

  it("blocks overlapping wallet and scan submissions, and ignores a late result after cancellation", async () => {
    let resolvePayment!: (value: unknown) => void;
    mocks.waitForSolanaPayment.mockReturnValue(
      new Promise((resolve) => {
        resolvePayment = resolve;
      }),
    );
    const { result } = renderHook(() => usePaymentFlow(), {
      wrapper: makeWrapper(),
    });
    let work!: Promise<unknown>;
    await act(async () => {
      work = result.current.scanPay(payArgs());
    });
    await waitFor(() => expect(result.current.scanWaiting).toBe(true));
    await act(async () => {
      await result.current.pay(payArgs());
      await result.current.scanPay(payArgs());
    });
    expect(mocks.createPaymentIntent).toHaveBeenCalledOnce();
    expect(mocks.ensureConnected).not.toHaveBeenCalled();
    act(() => result.current.cancelScan());
    expect(mocks.waitForSolanaPayment.mock.calls[0][0].signal.aborted).toBe(
      true,
    );
    await act(async () => {
      resolvePayment({
        signature: "late",
        walletAddress: "phone",
        verification: { success: true },
      });
      await work;
    });
    expect(result.current.completedOrder).toBeNull();
    expect(result.current.hasPendingScan()).toBe(true);
  });

  it("resumes the same intent and original receipt after remounting", async () => {
    mocks.waitForSolanaPayment.mockReturnValueOnce(new Promise(() => {}));
    const first = renderHook(() => usePaymentFlow(), {
      wrapper: makeWrapper(),
    });
    await act(async () => {
      void first.result.current.scanPay(payArgs());
    });
    await waitFor(() => expect(first.result.current.scan).not.toBeNull());
    first.unmount();
    const second = renderHook(() => usePaymentFlow(), {
      wrapper: makeWrapper(),
    });
    await waitFor(() =>
      expect(second.result.current.completedOrder?.txSignature).toBe(
        "scan-signature",
      ),
    );
    expect(mocks.createPaymentIntent).toHaveBeenCalledOnce();
    expect(second.result.current.completedOrder?.customer).toMatchObject(
      customer,
    );
    expect(mocks.waitForSolanaPayment.mock.calls[1][0].intentId).toBe(
      "intent-1",
    );
  });

  it("recovers an already settled order after remounting without waiting on RPC history", async () => {
    mocks.waitForSolanaPayment.mockReturnValueOnce(new Promise(() => {}));
    const first = renderHook(() => usePaymentFlow(), {
      wrapper: makeWrapper(),
    });
    await act(async () => {
      void first.result.current.scanPay(payArgs());
    });
    await waitFor(() => expect(first.result.current.scan).not.toBeNull());
    first.unmount();
    mocks.getPaymentIntent.mockResolvedValue({ status: "completed" });
    mocks.recordOrder.mockResolvedValue({
      txSignature: "server-signature",
      walletAddress: "server-wallet",
    });
    const second = renderHook(() => usePaymentFlow(), {
      wrapper: makeWrapper(),
    });
    await waitFor(() =>
      expect(second.result.current.completedOrder?.txSignature).toBe(
        "server-signature",
      ),
    );
    expect(mocks.waitForSolanaPayment).toHaveBeenCalledOnce();
    expect(mocks.createPaymentIntent).toHaveBeenCalledOnce();
  });

  it("uses a new idempotency key when switching from an extension to scan", async () => {
    mocks.ensureConnected.mockResolvedValue({
      signTransaction: vi
        .fn()
        .mockRejectedValue(
          Object.assign(new Error("cancelled"), { code: 4001 }),
        ),
    });
    const { result } = renderHook(() => usePaymentFlow(), {
      wrapper: makeWrapper(),
    });
    await act(async () => result.current.pay(payArgs()));
    await act(async () => result.current.scanPay(payArgs()));
    expect(mocks.createPaymentIntent).toHaveBeenCalledTimes(2);
    const [wallet, scan] = mocks.createPaymentIntent.mock.calls.map(
      ([args]) => args,
    );
    expect(wallet.idempotencyKey).not.toBe(scan.idempotencyKey);
    expect(scan.walletAddress).toBeUndefined();
  });

  it("creates a fresh intent only after a protected scan can be safely released", async () => {
    mocks.waitForSolanaPayment.mockRejectedValueOnce(
      Object.assign(new Error("timeout"), { code: "TIMEOUT" }),
    );
    mocks.canReplaceScan.mockResolvedValue(true);
    const { result } = renderHook(() => usePaymentFlow(), {
      wrapper: makeWrapper(),
    });
    await act(async () => result.current.scanPay(payArgs()));
    await act(async () => expect(await result.current.newScan()).toBe(true));
    await act(async () => result.current.scanPay(payArgs()));
    const keys = mocks.createPaymentIntent.mock.calls.map(
      ([args]) => args.idempotencyKey,
    );
    expect(keys).toHaveLength(2);
    expect(keys[0]).not.toBe(keys[1]);
  });
});

describe("usePaymentFlow", () => {
  it("protects a lost broadcast response across a remount without signing again", async () => {
    mocks.connection.sendRawTransaction.mockRejectedValue(
      new TypeError("Failed to fetch"),
    );
    mocks.post.mockReset();
    mocks.post
      .mockResolvedValueOnce({
        data: { orderId: "order-1", transaction: "dHhy" },
      })
      .mockResolvedValue({ data: { success: false } });
    mocks.get.mockResolvedValue({ data: { status: "created" } });
    mocks.connection.getSignatureStatuses.mockResolvedValue({ value: [null] });
    mocks.connection.getBlockHeight.mockResolvedValue(99);
    const first = renderHook(() => usePaymentFlow(), {
      wrapper: makeWrapper(),
    });
    await act(async () => first.result.current.pay(payArgs()));
    expect(
      JSON.parse(
        sessionStorage.getItem("wrhse.pending-payment.checkout") ?? "null",
      ),
    ).toMatchObject({
      signature:
        "2AXDGYSE4f2sz7tvMMzyHvUfcoJmxudvdhBcmiUSo6ijwfYmfZYsKRxboQMPh3R4kUhXRVdtSXFXMheka4Rc4P2",
      lastValidBlockHeight: 100,
    });
    first.unmount();
    const second = renderHook(() => usePaymentFlow(), {
      wrapper: makeWrapper(),
    });
    await act(async () => second.result.current.pay(payArgs()));
    expect(mocks.connection.sendRawTransaction).toHaveBeenCalledOnce();
    expect(mocks.createPaymentIntent).toHaveBeenCalledOnce();
    expect(second.result.current.error).toMatch(/still being checked/);
  });
  it("drops a deleted product from the saved cart instead of letting the buyer retry it", async () => {
    mocks.createPaymentIntent.mockRejectedValueOnce({
      response: {
        status: 400,
        data: {
          error: {
            code: "CHECKOUT_PRODUCT_UNAVAILABLE",
            message: "Product(s) not found: 7.",
            details: { productIds: [7] },
          },
        },
      },
    });
    const store = configureStore({
      reducer: { cart: cartReducer, auth: authReducer },
    });
    store.dispatch(addToCart({ ...products[0], tenantSlug: "gone" }));
    const onQuoteChanged = vi.fn();
    const { result } = renderHook(() => usePaymentFlow(), {
      wrapper: makeWrapper(store),
    });

    await act(async () => result.current.pay({ ...payArgs(), onQuoteChanged }));

    expect(store.getState().cart.products).toEqual([]);
    expect(result.current.error).toBe(
      "Ticket is no longer available and was removed from your cart.",
    );
    expect(onQuoteChanged).toHaveBeenCalled();
    expect(mocks.post).not.toHaveBeenCalled();
  });

  it("creates a new intent if the cart changes before a retry", async () => {
    mocks.post.mockReset();
    mocks.post
      .mockRejectedValueOnce({
        response: {
          status: 403,
          config: { url: "/webthree/build-payment-transaction" },
          data: { error: { message: "This wallet is not eligible." } },
        },
      })
      .mockResolvedValueOnce({
        data: { orderId: "order-2", transaction: "dHhy" },
      })
      .mockResolvedValueOnce({ data: { registered: true } })
      .mockResolvedValueOnce({ data: { success: true } });
    const { result } = renderHook(() => usePaymentFlow(), {
      wrapper: makeWrapper(),
    });

    await act(async () => result.current.pay(payArgs()));
    await act(async () =>
      result.current.pay({
        ...payArgs(),
        products: [{ ...products[0], quantity: 2 }],
      }),
    );

    expect(mocks.createPaymentIntent).toHaveBeenCalledTimes(2);
    expect(mocks.createPaymentIntent.mock.calls[0][0].idempotencyKey).not.toBe(
      mocks.createPaymentIntent.mock.calls[1][0].idempotencyKey,
    );
    expect(
      mocks.createPaymentIntent.mock.calls[1][0].lineItems[0].quantity,
    ).toBe(2);
  });

  it("builds for the new wallet when the buyer cancels approval and switches wallets", async () => {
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
      })
      .mockResolvedValueOnce({
        intentId: "intent-B",
        checkoutToken: "token-B",
      });
    mocks.post.mockReset();
    mocks.post
      .mockResolvedValueOnce({
        data: { orderId: "order-A", transaction: "dHhyQQ==" },
      })
      .mockResolvedValueOnce({
        data: { orderId: "order-B", transaction: "dHhyQg==" },
      })
      .mockResolvedValueOnce({ data: { registered: true } })
      .mockResolvedValueOnce({ data: { success: true } });
    const { result } = renderHook(() => usePaymentFlow(), {
      wrapper: makeWrapper(),
    });

    await act(async () => result.current.pay(payArgs()));
    await act(async () =>
      result.current.pay({ ...payArgs(), walletAddress: "wallet-B" }),
    );

    // A new intent for the new wallet, built for that wallet, not A's.
    expect(mocks.createPaymentIntent).toHaveBeenCalledTimes(2);
    expect(mocks.createPaymentIntent.mock.calls[1][0].walletAddress).toBe(
      "wallet-B",
    );
    expect(mocks.createPaymentIntent.mock.calls[0][0].idempotencyKey).not.toBe(
      mocks.createPaymentIntent.mock.calls[1][0].idempotencyKey,
    );
    const builds = mocks.post.mock.calls.filter(
      ([path]) => path === "/webthree/build-payment-transaction",
    );
    expect(
      builds.map(([, body]) => [body.intentId, body.walletAddress]),
    ).toEqual([
      ["intent-A", "wallet-address"],
      ["intent-B", "wallet-B"],
    ]);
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
      })
      .mockResolvedValueOnce({
        intentId: "intent-new",
        checkoutToken: "token-new",
      });
    mocks.post.mockReset();
    mocks.post
      .mockResolvedValueOnce({
        data: { orderId: "order-old", transaction: "dHhyQQ==" },
      })
      .mockRejectedValueOnce(expired)
      .mockResolvedValueOnce({
        data: { orderId: "order-new", transaction: "dHhyQg==" },
      })
      .mockResolvedValueOnce({ data: { registered: true } })
      .mockResolvedValueOnce({ data: { success: true } });
    const { result } = renderHook(() => usePaymentFlow(), {
      wrapper: makeWrapper(),
    });

    await act(async () => result.current.pay(payArgs()));
    expect(result.current.error).toMatch(
      /Press Pay again to start a fresh one/,
    );
    expect(mocks.connection.sendRawTransaction).not.toHaveBeenCalled();

    await act(async () => result.current.pay(payArgs()));

    expect(mocks.createPaymentIntent).toHaveBeenCalledTimes(2);
    expect(mocks.createPaymentIntent.mock.calls[0][0].idempotencyKey).not.toBe(
      mocks.createPaymentIntent.mock.calls[1][0].idempotencyKey,
    );
    const registered = mocks.post.mock.calls
      .filter(([path]) => path === "/webthree/register-payment-attempt")
      .map(([, body]) => body.intentId);
    expect(registered).toEqual(["intent-old", "intent-new"]);
    expect(mocks.connection.sendRawTransaction).toHaveBeenCalledTimes(1);
  });

  it("keeps the intent when a refused registration may still belong to a paid one", async () => {
    mocks.get.mockImplementation(async (path) => ({
      data: String(path).includes("/payment-intents/")
        ? { status: "completed" }
        : { eligible: true },
    }));
    mocks.post.mockReset();
    mocks.post
      .mockResolvedValueOnce({
        data: { orderId: "order-1", transaction: "dHhy" },
      })
      .mockRejectedValue(
        Object.assign(new Error("400"), {
          response: {
            status: 400,
            data: {
              message: "This checkout has expired or is no longer payable.",
            },
          },
        }),
      );
    const { result } = renderHook(() => usePaymentFlow(), {
      wrapper: makeWrapper(),
    });

    await act(async () => result.current.pay(payArgs()));
    await act(async () => result.current.pay(payArgs()));

    expect(mocks.createPaymentIntent).toHaveBeenCalledTimes(1);
    expect(result.current.error).not.toMatch(/start a fresh one/);
  });

  it("returns to the quote before wallet approval when catalog prices change", async () => {
    mocks.createPaymentIntent.mockResolvedValue({
      intentId: "intent-new-price",
      checkoutToken: "new-checkout-token",
      catalogItems: [
        { productId: 7, title: "Ticket", quantity: 1, unitPriceUsdc: 12 },
      ],
      breakdown: {
        netAmount: 12,
        vatAmount: 1.92,
        transactionFee: 0.19,
        total: 14.11,
      },
    });
    const store = configureStore({
      reducer: { cart: cartReducer, auth: authReducer },
    });
    store.dispatch(addToCart(products[0]));
    const onQuoteChanged = vi.fn();
    const { result } = renderHook(() => usePaymentFlow(), {
      wrapper: makeWrapper(store),
    });

    await act(async () => result.current.pay({ ...payArgs(), onQuoteChanged }));

    expect(onQuoteChanged).toHaveBeenCalledOnce();
    expect(store.getState().cart.products[0].price).toBe(12);
    expect(result.current.checkoutQuote?.total).toBe(14.11);
    expect(result.current.error).toMatch(/Review the updated total/);
    expect(mocks.get).not.toHaveBeenCalled();
    expect(mocks.connection.sendRawTransaction).not.toHaveBeenCalled();

    await act(async () =>
      result.current.pay({
        ...payArgs(),
        products: [{ ...products[0], price: 12 }],
        onQuoteChanged,
      }),
    );

    expect(mocks.createPaymentIntent).toHaveBeenCalledTimes(1);
    expect(mocks.get).not.toHaveBeenCalled();
  });

  it("reports each stage of a wallet payment while it is waiting, then clears it", async () => {
    const deferred = () => {
      let resolve: (value?: unknown) => void = () => {};
      const promise = new Promise((done) => {
        resolve = done;
      });
      return { promise, resolve };
    };
    const approval = deferred();
    const confirmation = deferred();
    const verification = deferred();
    mocks.ensureConnected.mockResolvedValue({
      signTransaction: vi.fn(async (transaction) => {
        await approval.promise;
        return transaction;
      }),
    });
    // signSendConfirm only waits on confirmation when the node echoes the
    // transaction's own signature back.
    mocks.connection.sendRawTransaction.mockResolvedValue(
      bs58.encode(new Uint8Array(64).fill(1)),
    );
    mocks.connection.confirmTransaction.mockImplementation(
      () => confirmation.promise,
    );
    mocks.post.mockReset();
    mocks.post
      .mockResolvedValueOnce({
        data: { orderId: "order-1", transaction: "dHhy" },
      })
      .mockResolvedValueOnce({ data: { registered: true } })
      .mockImplementationOnce(() => verification.promise);

    const { result } = renderHook(() => usePaymentFlow(), {
      wrapper: makeWrapper(),
    });
    expect(result.current.paymentStage).toBeNull();

    let payment!: Promise<unknown>;
    act(() => {
      payment = result.current.pay(payArgs());
    });
    await waitFor(() => expect(result.current.paymentStage).toBe("wallet"));

    await act(async () => approval.resolve());
    await waitFor(() => expect(result.current.paymentStage).toBe("confirming"));

    await act(async () => confirmation.resolve({ value: { err: null } }));
    await waitFor(() => expect(result.current.paymentStage).toBe("verifying"));

    await act(async () => {
      verification.resolve({ data: { success: true } });
      await payment;
    });
    expect(result.current.paymentStage).toBeNull();
    expect(result.current.txSignature).not.toBeNull();
  });

  it("clears the stage when the buyer rejects the wallet approval", async () => {
    mocks.ensureConnected.mockResolvedValue({
      signTransaction: vi.fn(async () => {
        throw Object.assign(new Error("User rejected"), { code: 4001 });
      }),
    });
    const { result } = renderHook(() => usePaymentFlow(), {
      wrapper: makeWrapper(),
    });

    await act(async () => result.current.pay(payArgs()));

    expect(result.current.paymentStage).toBeNull();
    expect(result.current.error).toBe("Transaction cancelled.");
  });

  it("requests a wallet balance refresh after payment verification", async () => {
    const refreshListener = vi.fn();
    window.addEventListener(WALLET_BALANCE_REFRESH_EVENT, refreshListener);
    const { result } = renderHook(() => usePaymentFlow(), {
      wrapper: makeWrapper(),
    });

    await act(async () => result.current.pay(payArgs()));

    expect(refreshListener).toHaveBeenCalledTimes(1);
    window.removeEventListener(WALLET_BALANCE_REFRESH_EVENT, refreshListener);
  });

  it("rebuilds the blockhash locally after an expired blockhash", async () => {
    mocks.connection.sendRawTransaction
      .mockRejectedValueOnce(new Error("blockhash not found"))
      .mockResolvedValueOnce(
        "2AXDGYSE4f2sz7tvMMzyHvUfcoJmxudvdhBcmiUSo6ijwfYmfZYsKRxboQMPh3R4kUhXRVdtSXFXMheka4Rc4P2",
      );
    const { result } = renderHook(() => usePaymentFlow(), {
      wrapper: makeWrapper(),
    });

    await act(async () => result.current.pay(payArgs()));

    expect(mocks.connection.sendRawTransaction).toHaveBeenCalledTimes(2);
    // Once per attempt now — attempt 0's hash is fetched fresh too, not
    // just the retry's.
    expect(mocks.connection.getLatestBlockhash).toHaveBeenCalledTimes(2);
    expect(mocks.post).toHaveBeenCalledWith(
      "/webthree/verify-payment",
      expect.objectContaining({
        signature:
          "2AXDGYSE4f2sz7tvMMzyHvUfcoJmxudvdhBcmiUSo6ijwfYmfZYsKRxboQMPh3R4kUhXRVdtSXFXMheka4Rc4P2",
      }),
    );
  });

  it("does not retry a real on-chain rejection", async () => {
    mocks.connection.sendRawTransaction.mockRejectedValue(
      new Error("insufficient funds"),
    );
    const { result } = renderHook(() => usePaymentFlow(), {
      wrapper: makeWrapper(),
    });

    await act(async () => result.current.pay(payArgs()));

    expect(mocks.connection.sendRawTransaction).toHaveBeenCalledTimes(1);
    // Still fetched once, for the single (non-retried) attempt.
    expect(mocks.connection.getLatestBlockhash).toHaveBeenCalledTimes(1);
    expect(result.current.error).toMatch(/Payment failed: insufficient funds/);
  });

  it("releases the saved payment when the node refuses the transaction, so the buyer can retry", async () => {
    // The signature is saved before the send; a refusal means nothing was
    // broadcast, so it must not leave a "don't pay again" record behind.
    mocks.connection.sendRawTransaction.mockRejectedValue(
      new SendError("Transaction simulation failed: custom program error: 0x1"),
    );
    const { result } = renderHook(() => usePaymentFlow(), {
      wrapper: makeWrapper(),
    });

    await act(async () => result.current.pay(payArgs()));

    expect(mocks.connection.sendRawTransaction).toHaveBeenCalledTimes(1);
    expect(sessionStorage.getItem("wrhse.pending-payment.checkout")).toBeNull();
    expect(result.current.error).not.toMatch(/do not pay again/i);
  });

  it("keeps a timed-out payment pending and prevents a second send", async () => {
    mocks.connection.sendRawTransaction.mockResolvedValue(
      "2AXDGYSE4f2sz7tvMMzyHvUfcoJmxudvdhBcmiUSo6ijwfYmfZYsKRxboQMPh3R4kUhXRVdtSXFXMheka4Rc4P2",
    );
    mocks.connection.confirmTransaction.mockRejectedValue(
      new Error(
        "Transaction was not confirmed: unknown if succeeded or failed",
      ),
    );
    mocks.connection.getSignatureStatuses.mockResolvedValue({ value: [null] });
    mocks.post.mockReset();
    mocks.post
      .mockResolvedValueOnce({
        data: { orderId: "order-1", transaction: "dHhy" },
      })
      .mockResolvedValueOnce({ data: { registered: true } })
      .mockResolvedValueOnce({ data: { success: false } });

    const { result } = renderHook(() => usePaymentFlow(), {
      wrapper: makeWrapper(),
    });

    await act(async () => result.current.pay(payArgs()));

    expect(result.current.error).toMatch(/may have been sent/i);
    expect(
      JSON.parse(
        sessionStorage.getItem("wrhse.pending-payment.checkout") ?? "null",
      ),
    ).toMatchObject({
      intentId: "intent-1",
      signature:
        "2AXDGYSE4f2sz7tvMMzyHvUfcoJmxudvdhBcmiUSo6ijwfYmfZYsKRxboQMPh3R4kUhXRVdtSXFXMheka4Rc4P2",
      checkoutToken: "private-checkout-token",
      lastValidBlockHeight: 100,
    });

    await act(async () => result.current.pay(payArgs()));

    expect(mocks.connection.sendRawTransaction).toHaveBeenCalledTimes(1);
    expect(result.current.error).toMatch(/still being checked/i);
  });

  it("releases an expired payment before a new checkout attempt", async () => {
    mocks.get.mockResolvedValue({ data: { status: "created" } });
    mocks.connection.getSignatureStatuses.mockResolvedValue({ value: [null] });
    mocks.connection.getBlockHeight.mockResolvedValue(200);
    mocks.connection.getTransaction.mockResolvedValue(null);
    const { result } = renderHook(() => usePaymentFlow(), {
      wrapper: makeWrapper(),
    });
    sessionStorage.setItem(
      "wrhse.pending-payment.checkout",
      JSON.stringify({
        intentId: "old-intent",
        signature: "old-signature",
        lastValidBlockHeight: 100,
        savedAt: Date.now(),
      }),
    );

    await act(async () => result.current.pay(payArgs()));

    expect(result.current.error).toMatch(/did not complete/i);
    expect(sessionStorage.getItem("wrhse.pending-payment.checkout")).toBeNull();
    expect(mocks.connection.sendRawTransaction).not.toHaveBeenCalled();

    await act(async () => result.current.pay(payArgs()));

    expect(mocks.createPaymentIntent).toHaveBeenCalledOnce();
    expect(mocks.connection.sendRawTransaction).toHaveBeenCalledOnce();
  });

  it("notices a completed pending payment when checkout remounts", async () => {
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
    expect(mocks.recordOrder).toHaveBeenCalledWith(
      expect.objectContaining({
        checkoutToken: "paid-checkout-token",
        txSignature: "paid-signature",
      }),
    );
    expect(mocks.connection.sendRawTransaction).not.toHaveBeenCalled();
  });

  it("retries with a fresh blockhash when the wallet fails to simulate before signing", async () => {
    const signTransaction = vi
      .fn()
      .mockRejectedValueOnce(
        new Error("Failed to simulate the results of this request."),
      )
      .mockImplementationOnce(async (transaction) => transaction);
    mocks.ensureConnected.mockResolvedValue({ signTransaction });
    mocks.connection.sendRawTransaction.mockResolvedValue(
      "2AXDGYSE4f2sz7tvMMzyHvUfcoJmxudvdhBcmiUSo6ijwfYmfZYsKRxboQMPh3R4kUhXRVdtSXFXMheka4Rc4P2",
    );
    mocks.post.mockReset();
    mocks.post
      .mockResolvedValueOnce({
        data: { orderId: "order-1", transaction: "dHhy" },
      })
      .mockResolvedValueOnce({ data: { registered: true } })
      .mockResolvedValueOnce({ data: { success: true } });

    const { result } = renderHook(() => usePaymentFlow(), {
      wrapper: makeWrapper(),
    });

    await act(async () => result.current.pay(payArgs()));

    expect(signTransaction).toHaveBeenCalledTimes(2);
    expect(mocks.connection.getLatestBlockhash).toHaveBeenCalledTimes(2);
    expect(mocks.connection.sendRawTransaction).toHaveBeenCalledTimes(1);
    expect(mocks.showToast).toHaveBeenCalledWith(
      expect.stringMatching(/took a little long/i),
      "info",
    );
    expect(result.current.txSignature).toBe(
      "2AXDGYSE4f2sz7tvMMzyHvUfcoJmxudvdhBcmiUSo6ijwfYmfZYsKRxboQMPh3R4kUhXRVdtSXFXMheka4Rc4P2",
    );
  });

  it("gives up on a genuine sign rejection without retrying", async () => {
    const signTransaction = vi.fn().mockRejectedValue({ code: 4001 });
    mocks.ensureConnected.mockResolvedValue({ signTransaction });

    const { result } = renderHook(() => usePaymentFlow(), {
      wrapper: makeWrapper(),
    });

    await act(async () => result.current.pay(payArgs()));

    expect(signTransaction).toHaveBeenCalledTimes(1);
    expect(mocks.connection.sendRawTransaction).not.toHaveBeenCalled();
    expect(result.current.error).toMatch(/Transaction cancelled/);
  });

  it("ignores a second submit while the first is in flight", async () => {
    let releaseConnection!: (value: unknown) => void;
    mocks.ensureConnected.mockReturnValue(
      new Promise((resolve) => {
        releaseConnection = resolve;
      }),
    );
    const { result } = renderHook(() => usePaymentFlow(), {
      wrapper: makeWrapper(),
    });

    let firstPayment!: Promise<unknown>;
    act(() => {
      firstPayment = result.current.pay(payArgs());
    });
    await act(async () => {
      await Promise.resolve();
      await result.current.pay(payArgs());
    });

    expect(mocks.ensureConnected).toHaveBeenCalledTimes(1);
    releaseConnection({
      signTransaction: vi.fn(async (transaction) => transaction),
    });
    await act(async () => firstPayment);
  });

  it("puts the server's quoted breakdown on the receipt of a first payment", async () => {
    const total = totalAmount(products);
    const quoted = {
      netAmount: 9.5,
      vatAmount: 0.4,
      transactionFee: Number((total - 9.9).toFixed(2)),
      total,
    };
    mocks.createPaymentIntent.mockResolvedValue({
      intentId: "intent-1",
      checkoutToken: "private-checkout-token",
      breakdown: quoted,
    });
    mocks.connection.sendRawTransaction.mockResolvedValue(
      "2AXDGYSE4f2sz7tvMMzyHvUfcoJmxudvdhBcmiUSo6ijwfYmfZYsKRxboQMPh3R4kUhXRVdtSXFXMheka4Rc4P2",
    );
    const { result } = renderHook(() => usePaymentFlow(), {
      wrapper: makeWrapper(),
    });

    await act(async () => result.current.pay(payArgs()));

    expect(result.current.completedOrder?.totals).toEqual({
      subtotal: quoted.netAmount,
      vat: quoted.vatAmount,
      fee: quoted.transactionFee,
      total: quoted.total,
    });
  });

  it("records what the payment service says was paid, not a conversion at the bundle's rate", async () => {
    mocks.post.mockReset();
    mocks.post
      .mockResolvedValueOnce({
        data: {
          orderId: "order-1",
          transaction: "dHhy",
          breakdown: { total: 34 },
        },
      })
      .mockResolvedValueOnce({ data: { registered: true } })
      .mockResolvedValueOnce({ data: { success: true, totalPaid: 35.28 } });
    const { result } = renderHook(() => usePaymentFlow(), {
      wrapper: makeWrapper(),
    });

    await act(async () =>
      result.current.pay({ ...payArgs(), paymentMethod: "HBX" }),
    );

    expect(result.current.completedOrder?.paidAmount).toBe(35.28);
  });

  it("falls back to the built transaction's amount when verification doesn't report one", async () => {
    mocks.post.mockReset();
    mocks.post
      .mockResolvedValueOnce({
        data: {
          orderId: "order-1",
          transaction: "dHhy",
          breakdown: { total: 34 },
        },
      })
      .mockResolvedValueOnce({ data: { registered: true } })
      .mockResolvedValueOnce({ data: { success: true } });
    const { result } = renderHook(() => usePaymentFlow(), {
      wrapper: makeWrapper(),
    });

    await act(async () =>
      result.current.pay({ ...payArgs(), paymentMethod: "HBX" }),
    );

    expect(result.current.completedOrder?.paidAmount).toBe(34);
  });

  it("keeps an event's date on the completed order's items, for the ticket PDF", async () => {
    const event = {
      id: 8,
      title: "Gala",
      price: 10,
      quantity: 1,
      eventStage: "advance",
      eventDate: "2026-12-01T00:00:00.000Z",
    };
    mocks.createPaymentIntent.mockResolvedValue({
      intentId: "intent-1",
      checkoutToken: "private-checkout-token",
      breakdown: {
        netAmount: 10,
        vatAmount: 0,
        transactionFee: 0,
        total: totalAmount([event]),
      },
    });
    mocks.connection.sendRawTransaction.mockResolvedValue(
      "2AXDGYSE4f2sz7tvMMzyHvUfcoJmxudvdhBcmiUSo6ijwfYmfZYsKRxboQMPh3R4kUhXRVdtSXFXMheka4Rc4P2",
    );
    const { result } = renderHook(() => usePaymentFlow(), {
      wrapper: makeWrapper(),
    });

    await act(async () =>
      result.current.pay({ ...payArgs(), products: [event] }),
    );

    expect(result.current.completedOrder?.items[0]).toEqual(
      expect.objectContaining({
        eventStage: "advance",
        eventDate: "2026-12-01T00:00:00.000Z",
      }),
    );
  });

  it("keeps the successful payment visible when recording the order fails", async () => {
    mocks.connection.sendRawTransaction.mockResolvedValue(
      "2AXDGYSE4f2sz7tvMMzyHvUfcoJmxudvdhBcmiUSo6ijwfYmfZYsKRxboQMPh3R4kUhXRVdtSXFXMheka4Rc4P2",
    );
    mocks.recordOrder.mockRejectedValue(new Error("order API unavailable"));
    const { result } = renderHook(() => usePaymentFlow(), {
      wrapper: makeWrapper(),
    });

    await act(async () => result.current.pay(payArgs()));
    await waitFor(() => expect(result.current.orderRecordFailed).toBe(true));

    expect(result.current.txSignature).toBe(
      "2AXDGYSE4f2sz7tvMMzyHvUfcoJmxudvdhBcmiUSo6ijwfYmfZYsKRxboQMPh3R4kUhXRVdtSXFXMheka4Rc4P2",
    );
    expect(result.current.completedOrder).toEqual(
      expect.objectContaining({
        txSignature:
          "2AXDGYSE4f2sz7tvMMzyHvUfcoJmxudvdhBcmiUSo6ijwfYmfZYsKRxboQMPh3R4kUhXRVdtSXFXMheka4Rc4P2",
        checkoutToken: "private-checkout-token",
      }),
    );
    await act(async () => result.current.retrySaveOrder());
    expect(mocks.recordOrder).toHaveBeenLastCalledWith(
      expect.objectContaining({ checkoutToken: "private-checkout-token" }),
    );
    expect(mocks.recordOrder).toHaveBeenCalledTimes(2);
    expect(mocks.post).toHaveBeenCalledTimes(3);
    expect(mocks.connection.sendRawTransaction).toHaveBeenCalledTimes(1);
  });

  it("retries saving a confirmed checkout after reload without another payment", async () => {
    mocks.connection.sendRawTransaction.mockResolvedValue(
      "2AXDGYSE4f2sz7tvMMzyHvUfcoJmxudvdhBcmiUSo6ijwfYmfZYsKRxboQMPh3R4kUhXRVdtSXFXMheka4Rc4P2",
    );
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
        txSignature:
          "2AXDGYSE4f2sz7tvMMzyHvUfcoJmxudvdhBcmiUSo6ijwfYmfZYsKRxboQMPh3R4kUhXRVdtSXFXMheka4Rc4P2",
      }),
    );
    expect(mocks.connection.sendRawTransaction).toHaveBeenCalledTimes(1);
    restored.unmount();
  });

  it("stops before payment when the API does not provide checkout access", async () => {
    mocks.createPaymentIntent.mockResolvedValue({ intentId: "legacy-intent" });
    const { result } = renderHook(() => usePaymentFlow(), {
      wrapper: makeWrapper(),
    });
    await act(async () => result.current.pay(payArgs()));
    expect(mocks.post).not.toHaveBeenCalled();
    expect(mocks.connection.sendRawTransaction).not.toHaveBeenCalled();
  });
});

it("keeps the same cinema key after a timeout, including across a remount", async () => {
  mocks.createPaymentIntent.mockRejectedValueOnce(
    new Error("provider timeout after reserving A1"),
  );
  const args = {
    ...payArgs(),
    products: [{ ...products[0], admissionKind: "CINEMA", seatIds: ["A1"] }],
  };
  const first = renderHook(() => usePaymentFlow(), { wrapper: makeWrapper() });
  await act(async () => first.result.current.pay(args));
  const key = mocks.createPaymentIntent.mock.calls[0][0].idempotencyKey;
  first.unmount();
  const second = renderHook(() => usePaymentFlow(), { wrapper: makeWrapper() });
  await act(async () => second.result.current.pay(args));
  expect(mocks.createPaymentIntent.mock.calls[1][0].idempotencyKey).toBe(key);
  expect(second.result.current.completedOrder).toBeTruthy();
  expect(localStorage.getItem("wrhse.cinema.checkout")).toBeNull();
});
it("retries an uncertain cinema creation in the same mount without taking another hold", async () => {
  mocks.createPaymentIntent.mockRejectedValueOnce(new Error("lost response"));
  const args = {
    ...payArgs(),
    products: [{ ...products[0], admissionKind: "CINEMA", seatIds: ["A1"] }],
  };
  const view = renderHook(() => usePaymentFlow(), { wrapper: makeWrapper() });
  await act(async () => view.result.current.pay(args));
  await act(async () => view.result.current.pay(args));
  expect(mocks.createPaymentIntent.mock.calls[1][0].idempotencyKey).toBe(
    mocks.createPaymentIntent.mock.calls[0][0].idempotencyKey,
  );
});
it("does not create a different cinema hold after an uncertain response", async () => {
  const args = {
    ...payArgs(),
    products: [{ ...products[0], admissionKind: "CINEMA", seatIds: ["A1"] }],
  };
  mocks.createPaymentIntent.mockRejectedValueOnce(new Error("lost response"));
  const view = renderHook(() => usePaymentFlow(), { wrapper: makeWrapper() });
  await act(async () => view.result.current.pay(args));
  await act(async () =>
    view.result.current.pay({
      ...args,
      products: [{ ...args.products[0], seatIds: ["B1"] }],
    }),
  );
  expect(
    mocks.createPaymentIntent.mock.calls[1][0].lineItems[0].seatIds,
  ).toEqual(["A1"]);
  expect(mocks.post).not.toHaveBeenCalled();
  expect(view.result.current.error).toMatch(/previous cinema checkout/);
});
it.each([
  { code: "CINEMA_SEAT_TAKEN" },
  { code: "CINEMA_ATTEMPT_CONFLICT", details: { inventoryReleased: true } },
])(
  "starts a fresh cinema key only after a definite rejection or confirmed release: $code",
  async (error) => {
    const args = {
      ...payArgs(),
      products: [{ ...products[0], admissionKind: "CINEMA", seatIds: ["A1"] }],
    };
    mocks.createPaymentIntent.mockRejectedValueOnce({
      response: { status: 409, data: { error } },
    });
    const view = renderHook(() => usePaymentFlow(), { wrapper: makeWrapper() });
    await act(async () => view.result.current.pay(args));
    const key = mocks.createPaymentIntent.mock.calls[0][0].idempotencyKey;
    expect(localStorage.getItem("wrhse.cinema.checkout")).toBeNull();
    await act(async () => view.result.current.pay(args));
    expect(mocks.createPaymentIntent.mock.calls[1][0].idempotencyKey).not.toBe(
      key,
    );
  },
);
it("makes no cinema request when its durable attempt cannot be stored", async () => {
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new Error("storage denied");
  });
  const view = renderHook(() => usePaymentFlow(), { wrapper: makeWrapper() });
  await act(async () =>
    view.result.current.pay({
      ...payArgs(),
      products: [{ ...products[0], admissionKind: "CINEMA", seatIds: ["A1"] }],
    }),
  );
  expect(mocks.createPaymentIntent).not.toHaveBeenCalled();
  expect(mocks.post).not.toHaveBeenCalled();
});

it("blocks checkout when a saved cinema draft is damaged instead of replacing it", async () => {
  localStorage.setItem("wrhse.cinema.checkout", "corrupt");
  const view = renderHook(() => usePaymentFlow(), { wrapper: makeWrapper() });
  await act(async () =>
    view.result.current.pay({
      ...payArgs(),
      products: [{ ...products[0], admissionKind: "CINEMA", seatIds: ["A1"] }],
    }),
  );
  expect(mocks.createPaymentIntent).not.toHaveBeenCalled();
  expect(view.result.current.error).toMatch(
    /saved cinema checkout.*could not be read/,
  );
  expect(localStorage.getItem("wrhse.cinema.checkout")).toBe("corrupt");
});
it("allows a different cart after the original cinema hold is authoritatively released", async () => {
  const args = {
    ...payArgs(),
    products: [{ ...products[0], admissionKind: "CINEMA", seatIds: ["A1"] }],
  };
  mocks.createPaymentIntent.mockRejectedValueOnce(new Error("lost response"));
  const view = renderHook(() => usePaymentFlow(), { wrapper: makeWrapper() });
  await act(async () => view.result.current.pay(args));
  const original = mocks.createPaymentIntent.mock.calls[0][0].idempotencyKey;
  mocks.createPaymentIntent.mockRejectedValueOnce({
    response: {
      status: 409,
      data: {
        error: {
          code: "CINEMA_ATTEMPT_CONFLICT",
          message: "Seats released",
          details: { inventoryReleased: true },
        },
      },
    },
  });
  const edited = {
    ...args,
    products: [{ ...args.products[0], seatIds: ["B1"] }],
  };
  await act(async () => view.result.current.pay(edited));
  expect(localStorage.getItem("wrhse.cinema.checkout")).toBeNull();
  await act(async () => view.result.current.pay(edited));
  expect(mocks.createPaymentIntent.mock.calls[2][0].idempotencyKey).not.toBe(
    original,
  );
  expect(
    mocks.createPaymentIntent.mock.calls[2][0].lineItems[0].seatIds,
  ).toEqual(["B1"]);
  expect(view.result.current.completedOrder).toBeTruthy();
});

it("still completes a confirmed checkout when browser cleanup becomes unavailable", async () => {
  vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
    throw new Error("storage unavailable");
  });
  const view = renderHook(() => usePaymentFlow(), { wrapper: makeWrapper() });
  await act(async () => view.result.current.pay(payArgs()));
  expect(view.result.current.completedOrder?.intentId).toBe("intent-1");
  expect(view.result.current.error).toBeNull();
  expect(mocks.recordOrder).toHaveBeenCalled();
});
