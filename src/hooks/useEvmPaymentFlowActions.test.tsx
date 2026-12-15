import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { evmIntentSchema } from "../api/multichainApi";
import { readEvmAttempt, saveEvmAttempt } from "../lib/evmPending";

const mocks = vi.hoisted(() => ({
  post: vi.fn(),
  status: vi.fn(),
  record: vi.fn(),
  send: vi.fn(),
  idle: vi.fn(),
  dispatch: vi.fn(),
}));
vi.mock("react-redux", () => ({ useDispatch: () => mocks.dispatch }));
vi.mock("../api/httpClient", () => ({ http: { post: mocks.post } }));
vi.mock("../api/storeApi", () => ({ recordOrder: mocks.record }));
vi.mock("../api/multichainApi", async (importOriginal) => ({
  ...(await importOriginal()),
  getEvmCheckoutStatus: mocks.status,
}));
vi.mock("../lib/evmWallet", () => ({
  sendEvmTransfers: mocks.send,
  waitUntilWalletIdle: mocks.idle,
}));

import useEvmPaymentFlow from "./useEvmPaymentFlow";

const payer = "0x1111111111111111111111111111111111111111";
const intent = evmIntentSchema.parse({
  intentId: "evm:8453:aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
  checkoutToken: "private-checkout",
  chain: "evm:8453",
  chainId: 8453,
  payer,
  tokenIdentifier: payer,
  confirmationPolicy: "finalized",
  expiresAt: new Date(Date.now() + 600000).toISOString(),
  status: "pending",
  amountUnits: "5880000",
  transfers: [
    {
      to: "0x2222222222222222222222222222222222222222",
      amountUnits: "5000000",
    },
    { to: "0x3333333333333333333333333333333333333333", amountUnits: "800000" },
    { to: "0x4444444444444444444444444444444444444444", amountUnits: "80000" },
  ],
  breakdown: {
    netAmount: 5,
    vatAmount: 0.8,
    transactionFee: 0.08,
    total: 5.88,
    currency: "USDC",
  },
  catalogItems: [
    { productId: 1, title: "Ticket", quantity: 1, unitPriceUsdc: 5 },
  ],
});
const props = {
  products: [{ id: 1, quantity: 1, price: 5 }],
  customer: { name: "Ada", email: "ada@example.invalid" },
  detectedCountry: "KE",
  walletAddress: payer,
  paymentChain: "evm:8453",
};
const settled = {
  success: true,
  status: "completed",
  signature: "0xpaid",
  walletAddress: payer,
};

beforeEach(() => {
  vi.resetAllMocks();
  sessionStorage.clear();
  localStorage.clear();
  mocks.post.mockResolvedValue({ data: intent });
  mocks.send.mockImplementation(
    async (
      _intent: unknown,
      legs: number[],
      _sent: unknown,
      _stage: unknown,
      onSent: (index: number, hash: string) => void,
    ) => {
      legs.forEach((index) => onSent(index, "0xpaid"));
      return legs.map(() => "0xpaid");
    },
  );
  mocks.record.mockResolvedValue({ id: "order-1" });
  mocks.status.mockImplementation(async () =>
    mocks.send.mock.calls.length
      ? settled
      : {
          success: false,
          status: "pending",
          safeToReplace: false,
          legs: [{ paid: false }, { paid: false }, { paid: false }],
        },
  );
});

describe("EVM payment flow actions", () => {
  it("retries a paid order record through recovery without charging again", async () => {
    mocks.record.mockRejectedValueOnce(new Error("Recording unavailable"));
    const { result } = renderHook(() => useEvmPaymentFlow());
    await act(() => result.current.pay(props));
    expect(result.current.orderRecordFailed).toBe(true);

    await act(async () => result.current.retrySaveOrder());
    await waitFor(() => expect(result.current.completedOrder).toBeTruthy());
    expect(mocks.send).toHaveBeenCalledTimes(1);
  });

  it("opens the wallet when the chain log read fails before anything was sent", async () => {
    const chainLogFailure = Object.assign(
      new Error(
        "Payment engine unavailable. Retain your payment attempt and retry.",
      ),
      {
        response: {
          status: 502,
          data: { error: { code: "UNKNOWN_ERROR" } },
        },
      },
    );
    mocks.status.mockImplementation(async () => {
      if (!mocks.send.mock.calls.length) throw chainLogFailure;
      return settled;
    });
    const { result } = renderHook(() => useEvmPaymentFlow());
    await act(() => result.current.pay(props));
    expect(mocks.send).toHaveBeenCalledTimes(1);
    expect(result.current.completedOrder).toBeTruthy();
    expect(result.current.error).toBeNull();
  });

  it("replaces an unsent quote when the cart changes and status cannot be read", async () => {
    saveEvmAttempt({
      key: "unsent-attempt",
      fingerprint: "saved",
      request: {},
      intent,
      beforeWallet: true,
    });
    mocks.status.mockImplementation(async () => {
      if (!mocks.send.mock.calls.length) throw new Error("Bad Gateway");
      return settled;
    });
    const { result } = renderHook(() => useEvmPaymentFlow());
    await act(() =>
      result.current.pay({
        ...props,
        products: [{ id: 1, quantity: 2, price: 5 }],
      }),
    );
    expect(result.current.error).toBeNull();
    expect(mocks.post.mock.calls[0][1].idempotencyKey).not.toBe(
      "unsent-attempt",
    );
    expect(mocks.send).toHaveBeenCalledOnce();
  });

  it("opens the wallet for a saved unsent quote when chain status fails", async () => {
    const request = {
      checkoutProtocol: 1,
      customer: { ...props.customer, country: "KE" },
      lineItems: [{ productId: 1, quantity: 1 }],
      walletAddress: payer,
      paymentChain: "evm:8453",
      paymentMethod: "USDC",
    };
    saveEvmAttempt({
      key: "unsent-quote",
      fingerprint: JSON.stringify(request),
      request,
      intent,
      beforeWallet: true,
    });
    mocks.status.mockImplementation(async () => {
      if (!mocks.send.mock.calls.length)
        throw new Error("chain log unavailable");
      return settled;
    });
    const { result } = renderHook(() => useEvmPaymentFlow());
    await act(() => result.current.pay(props));
    expect(mocks.send).toHaveBeenCalledTimes(1);
    expect(result.current.error).toBeNull();
  });

  it("does not resubmit or replace a payment while chain status is unavailable", async () => {
    const request = {
      checkoutProtocol: 1,
      customer: { ...props.customer, country: "KE" },
      lineItems: [{ productId: 1, quantity: 1 }],
      walletAddress: payer,
      paymentChain: "evm:8453",
      paymentMethod: "USDC",
    };
    saveEvmAttempt({
      key: "submitted-quote",
      fingerprint: JSON.stringify(request),
      request,
      intent,
      signature: "0xsubmitted",
    });
    mocks.status.mockRejectedValue(new Error("chain log unavailable"));
    const { result } = renderHook(() => useEvmPaymentFlow());
    await act(() => result.current.pay(props));
    expect(mocks.send).not.toHaveBeenCalled();
    expect(result.current.error).toMatch(/still checking/i);
    let allowed = false;
    await act(async () => {
      allowed = await result.current.checkBeforeSwitch();
    });
    expect(allowed).toBe(false);
    expect(mocks.post).not.toHaveBeenCalled();
  });

  it("does not replace a legacy attempt that may have been sent", async () => {
    mocks.status.mockImplementation(async () =>
      mocks.send.mock.calls.length
        ? settled
        : {
            success: false,
            status: "pending",
            safeToReplace: false,
            legs: [],
          },
    );
    saveEvmAttempt({
      key: "legacy-attempt",
      fingerprint: "an older cart",
      request: {},
      intent,
    });
    const { result } = renderHook(() => useEvmPaymentFlow());
    await waitFor(() => expect(mocks.status).toHaveBeenCalled());
    await act(async () => {});
    await act(() => result.current.pay(props));
    expect(result.current.completedOrder).toBeNull();
    expect(readEvmAttempt()?.key).toBe("legacy-attempt");
    expect(mocks.post).not.toHaveBeenCalled();
    expect(mocks.send).not.toHaveBeenCalled();
  });

  it("reset clears the visible payment error and stage", async () => {
    const { result } = renderHook(() => useEvmPaymentFlow());
    await act(() =>
      result.current.pay({ ...props, validationError: "Fix details" }),
    );
    expect(result.current.error).toBe("Fix details");
    act(() => result.current.reset());
    expect(result.current.error).toBeNull();
    expect(result.current.stage).toBeNull();
  });
});
