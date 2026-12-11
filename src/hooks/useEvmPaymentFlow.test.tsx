import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { saveEvmAttempt, readEvmAttempt } from "../lib/evmPending";
import { evmIntentSchema } from "../api/multichainApi";
import { saveCinemaCheckoutAttempt } from "../lib/cinemaCheckoutAttempt";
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
const pendingStatus = (legs: { paid: boolean }[] = [{ paid: false }]) => ({
  success: false as const,
  status: "pending" as const,
  safeToReplace: false,
  legs,
});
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
  mocks.record.mockResolvedValue({
    id: "order-1",
    tickets: [{ code: "code-1" }],
  });
  mocks.status.mockImplementation(async () =>
    mocks.send.mock.calls.length
      ? settled
      : pendingStatus([{ paid: false }, { paid: false }, { paid: false }]),
  );
});
describe("EVM recovery", () => {
  it("blocks a new charge when the previous payment record is damaged", async () => {
    localStorage.setItem("wrhse.multichain.checkout", "corrupted");
    const { result } = renderHook(() => useEvmPaymentFlow());
    await waitFor(() => expect(result.current.error).toMatch(/saved payment/));
    await act(() => result.current.pay(props));
    expect(mocks.post).not.toHaveBeenCalled();
    expect(mocks.send).not.toHaveBeenCalled();
  });
  it("records confirmed orders and clears the cart only after durable fulfillment", async () => {
    const { result } = renderHook(() => useEvmPaymentFlow());
    await act(() => result.current.pay(props));
    expect(mocks.send).toHaveBeenCalledTimes(1);
    expect(mocks.record).toHaveBeenCalledWith(
      expect.objectContaining({
        checkoutToken: "private-checkout",
        paymentMethod: "USDC",
      }),
    );
    expect(result.current.completedOrder?.paymentChain).toBe("evm:8453");
    expect(readEvmAttempt()).toBeNull();
    expect(mocks.dispatch).toHaveBeenCalled();
  });
  it("resumes a part-paid checkout by sending only the transfers the chain does not show", async () => {
    mocks.status.mockResolvedValueOnce({
      success: false,
      status: "pending",
      safeToReplace: false,
      legs: [{ paid: true }, { paid: false }, { paid: false }],
    });
    const { result } = renderHook(() => useEvmPaymentFlow());
    await act(() => result.current.pay(props));
    expect(mocks.send).toHaveBeenCalledTimes(1);
    expect(mocks.send.mock.calls[0][1]).toEqual([1, 2]);
    expect(result.current.completedOrder).toBeTruthy();
  });
  it("sends nothing when every transfer is already on chain", async () => {
    mocks.status.mockResolvedValue({
      ...settled,
      legs: [{ paid: true }, { paid: true }, { paid: true }],
    });
    const { result } = renderHook(() => useEvmPaymentFlow());
    await act(() => result.current.pay(props));
    expect(mocks.send).not.toHaveBeenCalled();
    expect(result.current.completedOrder).toBeTruthy();
  });
  it("recovers a lost creation response using the original attempt key without broadcasting", async () => {
    mocks.status.mockResolvedValue(settled);
    saveEvmAttempt({
      key: "original-attempt",
      fingerprint: "saved",
      request: { customer: props.customer },
    });
    const { result } = renderHook(() => useEvmPaymentFlow());
    await waitFor(() => expect(result.current.completedOrder).toBeTruthy());
    expect(mocks.post).toHaveBeenCalledWith(
      "/webthree/create-payment-intent",
      expect.objectContaining({ idempotencyKey: "original-attempt" }),
    );
    expect(mocks.send).not.toHaveBeenCalled();
  });
  it("keeps a paid attempt when recording fails and retries without a second payment", async () => {
    mocks.record.mockRejectedValueOnce(new Error("Saving unavailable"));
    const { result } = renderHook(() => useEvmPaymentFlow());
    await act(() => result.current.pay(props));
    expect(result.current.orderRecordFailed).toBe(true);
    expect(readEvmAttempt()?.signature).toBe("0xpaid");
    expect(mocks.dispatch).not.toHaveBeenCalled();
    await act(() => result.current.pay(props));
    expect(result.current.completedOrder).toBeTruthy();
    expect(mocks.send).toHaveBeenCalledTimes(1);
  });
  it("starts a fresh quote when the saved one ran out of time and nothing was sent from here", async () => {
    const stale = {
      ...intent,
      expiresAt: new Date(Date.now() - 60000).toISOString(),
    };
    saveEvmAttempt({
      key: "old-attempt",
      fingerprint: "saved",
      request: {},
      intent: stale,
    });
    // The engine still says pending (its expiry waits on chain finality), with no leg paid.
    mocks.status
      .mockResolvedValueOnce(pendingStatus())
      .mockResolvedValueOnce(pendingStatus())
      .mockResolvedValueOnce(pendingStatus())
      .mockResolvedValueOnce(pendingStatus())
      .mockResolvedValue(settled);
    const { result } = renderHook(() => useEvmPaymentFlow());
    await waitFor(() => expect(mocks.status).toHaveBeenCalled());
    await act(() => result.current.pay(props));
    expect(mocks.post).toHaveBeenCalledTimes(1);
    expect(mocks.post.mock.calls[0][1].idempotencyKey).not.toBe("old-attempt");
    expect(mocks.send).toHaveBeenCalledTimes(1);
  });
});

describe("EVM checkout recovery and cart changes", () => {
  it("keeps a timed-out quote when a transfer was already sent for it", async () => {
    const stale = {
      ...intent,
      expiresAt: new Date(Date.now() - 60000).toISOString(),
    };
    saveEvmAttempt({
      key: "old-attempt",
      fingerprint: "saved",
      request: {},
      intent: stale,
      sent: { 0: "0xsent" },
    });
    mocks.status.mockResolvedValue(pendingStatus());
    const { result } = renderHook(() => useEvmPaymentFlow());
    await waitFor(() => expect(mocks.status).toHaveBeenCalled());
    await act(() => result.current.pay(props));
    expect(mocks.status.mock.calls.length).toBeGreaterThan(1);
    expect(mocks.post).not.toHaveBeenCalled();
    expect(readEvmAttempt()?.key).toBe("old-attempt");
  });
  it("a failure before anything reached the wallet is reported at once, never as a payment in flight", async () => {
    mocks.status.mockResolvedValue(pendingStatus());
    mocks.send.mockRejectedValue(
      Object.assign(
        new Error(
          "Your wallet has 8.24 USDC on Base Sepolia but this payment needs 23.52.",
        ),
        { notSent: true },
      ),
    );
    const { result } = renderHook(() => useEvmPaymentFlow());
    const before = mocks.status.mock.calls.length;
    await act(() => result.current.pay(props));
    expect(result.current.error).toMatch(/8.24 USDC/);
    // No "checking whether it went through" polling: nothing was sent.
    expect(mocks.status.mock.calls.length - before).toBeLessThanOrEqual(1);
    expect(result.current.paymentStage).toBeNull();
  });
  it("blocks another chain until the engine proves expiry", async () => {
    mocks.status.mockResolvedValue({
      success: false,
      status: "expired",
      safeToReplace: false,
    });
    saveEvmAttempt({
      key: "original-attempt",
      fingerprint: "saved",
      request: {},
      intent,
    });
    const { result } = renderHook(() => useEvmPaymentFlow());
    await waitFor(() => expect(mocks.status).toHaveBeenCalled());
    let allowed;
    await act(async () => {
      allowed = await result.current.checkBeforeSwitch();
    });
    expect(allowed).toBe(false);
    expect(readEvmAttempt()).toBeTruthy();
    mocks.status.mockResolvedValue({
      success: false,
      status: "expired",
      safeToReplace: true,
    });
    await act(async () => {
      allowed = await result.current.checkBeforeSwitch();
    });
    expect(allowed).toBe(true);
    expect(readEvmAttempt()).toBeNull();
  });
  it("does not cancel a payment that may have reached the wallet", async () => {
    const request = savedRequest();
    saveEvmAttempt({
      key: "submitted-attempt",
      fingerprint: JSON.stringify(request),
      request,
      intent,
      signature: "0xsubmitted",
    });
    mocks.status.mockResolvedValue(
      pendingStatus([{ paid: false }, { paid: false }, { paid: false }]),
    );
    const { result } = renderHook(() => useEvmPaymentFlow());
    await waitFor(() => expect(mocks.status).toHaveBeenCalled());
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    await act(async () => {
      await result.current.checkBeforeSwitch();
    });
    expect(result.current.pendingPaymentActions).toBe(true);
    expect(result.current.canCancelPendingPayment).toBe(false);
    let cancelled;
    await act(async () => {
      cancelled = await result.current.cancelUnsentPendingPayment();
    });
    expect(cancelled).toBe(false);
    expect(readEvmAttempt()?.key).toBe("submitted-attempt");
  });
  it("after a price change, an edited cart gets a fresh quote instead of being blocked", async () => {
    const pending = pendingStatus([]);
    mocks.status.mockResolvedValue(pending);
    // The first quote comes back at a new price, so checkout stops for the buyer to review it.
    mocks.post.mockResolvedValueOnce({
      data: {
        ...intent,
        catalogItems: [{ ...intent.catalogItems[0], unitPriceUsdc: 6 }],
      },
    });
    const { result } = renderHook(() => useEvmPaymentFlow());
    await act(() => result.current.pay(props));
    expect(result.current.error).toMatch(/Prices changed/);
    expect(mocks.send).not.toHaveBeenCalled();
    const firstKey = mocks.post.mock.calls[0][1].idempotencyKey;

    // The buyer changes the cart and pays again. The first quote is still open, unpaid.
    mocks.status
      .mockResolvedValueOnce(pending)
      .mockResolvedValueOnce(pending)
      .mockResolvedValue(settled);
    await act(() =>
      result.current.pay({
        ...props,
        products: [{ id: 1, quantity: 2, price: 5 }],
      }),
    );
    expect(result.current.error).toBeNull();
    expect(mocks.post).toHaveBeenCalledTimes(2);
    expect(mocks.post.mock.calls[1][1].idempotencyKey).not.toBe(firstKey);
    expect(mocks.post.mock.calls[1][1].lineItems).toEqual([
      { productId: 1, quantity: 2 },
    ]);
    // The replacement names the unpaid quote it replaces, so the engine can close it.
    expect(mocks.post.mock.calls[1][1].replacesAttemptKey).toBe(firstKey);
    expect(mocks.send).toHaveBeenCalledTimes(1);
    expect(result.current.completedOrder).toBeTruthy();
  });
});

describe("EVM replacement attempt recovery", () => {
  it("a replacement whose first request got no answer keeps naming the quote it replaces on retry", async () => {
    mocks.status.mockResolvedValue(settled);
    saveEvmAttempt({
      key: "replacement-attempt",
      fingerprint: "saved",
      request: { customer: props.customer },
      replaces: "replaced-attempt",
    });
    const { result } = renderHook(() => useEvmPaymentFlow());
    await waitFor(() => expect(result.current.completedOrder).toBeTruthy());
    expect(mocks.post).toHaveBeenCalledWith(
      "/webthree/create-payment-intent",
      expect.objectContaining({
        idempotencyKey: "replacement-attempt",
        replacesAttemptKey: "replaced-attempt",
      }),
    );
  });
  it("an attempt the wallet was asked to pay still blocks a changed cart", async () => {
    mocks.status.mockResolvedValue(pendingStatus([]));
    mocks.send.mockRejectedValueOnce(
      Object.assign(new Error("declined"), { code: 4001 }),
    );
    const { result } = renderHook(() => useEvmPaymentFlow());
    await act(() => result.current.pay(props));
    expect(mocks.send).toHaveBeenCalledTimes(1);
    expect(readEvmAttempt()?.beforeWallet).toBeUndefined();
    await act(() =>
      result.current.pay({
        ...props,
        products: [{ id: 1, quantity: 2, price: 5 }],
      }),
    );
    expect(result.current.error).toMatch(/still in progress/);
    expect(mocks.post).toHaveBeenCalledTimes(1);
    expect(mocks.send).toHaveBeenCalledTimes(1);
  });
  it("an attempt saved before this release is treated as possibly sent", async () => {
    mocks.status.mockResolvedValue(pendingStatus([]));
    saveEvmAttempt({
      key: "legacy-attempt",
      fingerprint: "an older cart",
      request: {},
      intent,
    });
    const { result } = renderHook(() => useEvmPaymentFlow());
    // Let the on-mount recovery check finish; pay() waits for no other check.
    await waitFor(() => expect(mocks.status).toHaveBeenCalled());
    await act(async () => {});
    await act(() => result.current.pay(props));
    expect(result.current.error).toMatch(/still in progress/);
    expect(mocks.post).not.toHaveBeenCalled();
    expect(mocks.send).not.toHaveBeenCalled();
  });
});

it("rejects taken seats before payment and lets an edited cart start a fresh attempt", async () => {
  mocks.post.mockRejectedValueOnce(
    Object.assign(new Error("Pick other seats"), {
      response: { status: 409, data: { error: { code: "CINEMA_SEAT_TAKEN" } } },
    }),
  );
  const a = {
    ...props,
    products: [
      { ...props.products[0], admissionKind: "CINEMA", seatIds: ["A1"] },
    ],
  };
  const view = renderHook(() => useEvmPaymentFlow());
  await act(() => view.result.current.pay(a));
  const firstKey = mocks.post.mock.calls[0][1].idempotencyKey;
  expect(readEvmAttempt()).toBeNull();
  expect(mocks.send).not.toHaveBeenCalled();
  await act(() =>
    view.result.current.pay({
      ...a,
      products: [{ ...a.products[0], seatIds: ["B1"] }],
    }),
  );
  expect(mocks.post.mock.calls[1][1].idempotencyKey).not.toBe(firstKey);
  expect(mocks.post.mock.calls[1][1].lineItems[0].seatIds).toEqual(["B1"]);
  expect(view.result.current.completedOrder).toBeTruthy();
});
it("discards a definitively rejected lost-creation retry on mount", async () => {
  saveEvmAttempt({
    key: "rejected-attempt",
    fingerprint: "saved",
    request: props,
    beforeWallet: true,
  });
  mocks.post.mockRejectedValueOnce(
    Object.assign(new Error("Pick other seats"), {
      response: { status: 409, data: { error: { code: "CINEMA_SEAT_TAKEN" } } },
    }),
  );
  const view = renderHook(() => useEvmPaymentFlow());
  await waitFor(() => expect(readEvmAttempt()).toBeNull());
  expect(view.result.current.error).toMatch(/Pick other seats/);
  expect(mocks.send).not.toHaveBeenCalled();
  await act(() => view.result.current.pay(props));
  expect(view.result.current.completedOrder).toBeTruthy();
});
it("keeps an uncertain creation response and its original key on retry", async () => {
  mocks.post.mockRejectedValueOnce(new Error("provider timeout"));
  const view = renderHook(() => useEvmPaymentFlow());
  await act(() => view.result.current.pay(props));
  const firstKey = readEvmAttempt()?.key;
  mocks.status.mockResolvedValue(settled);
  await act(() => view.result.current.pay(props));
  expect(mocks.post.mock.calls[1][1].idempotencyKey).toBe(firstKey);
  expect(mocks.send).not.toHaveBeenCalled();
  expect(view.result.current.completedOrder).toBeTruthy();
});
function savedRequest() {
  return {
    checkoutProtocol: 1,
    customer: { ...props.customer, country: "KE" },
    lineItems: [{ productId: 1, quantity: 1 }],
    walletAddress: payer,
    paymentChain: "evm:8453",
    paymentMethod: "USDC",
  };
}
it("never sends remaining legs for an underpaid payment, and preserves its refund context", async () => {
  const request = savedRequest();
  saveEvmAttempt({
    key: "held-payment",
    fingerprint: JSON.stringify(request),
    request,
    intent,
    signature: "0xpaid",
  });
  mocks.status.mockResolvedValue({
    success: false,
    status: "underpaid",
    safeToReplace: false,
    legs: [{ paid: true }, { paid: false }, { paid: false }],
  });
  const view = renderHook(() => useEvmPaymentFlow());
  await waitFor(() => expect(view.result.current.error).toMatch(/refund/));
  await act(() => view.result.current.pay(props));
  expect(mocks.send).not.toHaveBeenCalled();
  expect(readEvmAttempt()?.key).toBe("held-payment");
});
it("clears an operator-refunded payment and allows chain switching without another transfer", async () => {
  const request = savedRequest();
  saveEvmAttempt({
    key: "refunded-payment",
    fingerprint: JSON.stringify(request),
    request,
    intent,
    signature: "0xpaid",
  });
  mocks.status.mockResolvedValue({
    success: false,
    status: "refunded",
    safeToReplace: false,
    legs: [{ paid: true }, { paid: false }, { paid: false }],
  });
  const view = renderHook(() => useEvmPaymentFlow());
  await waitFor(() => expect(readEvmAttempt()).toBeNull());
  let allowed;
  await act(async () => {
    allowed = await view.result.current.checkBeforeSwitch();
  });
  expect(allowed).toBe(true);
  expect(mocks.send).not.toHaveBeenCalled();
});
it.each(["underpaid", "refunded", "expired", "confirming", "completed"])(
  "a status race to %s before the wallet sends nothing",
  async (status) => {
    mocks.status.mockResolvedValue({
      success: false,
      status,
      safeToReplace: false,
      legs: [{ paid: true }, { paid: false }, { paid: false }],
    });
    const view = renderHook(() => useEvmPaymentFlow());
    await act(() => view.result.current.pay(props));
    expect(mocks.send).not.toHaveBeenCalled();
  },
);
it("does not offer transfers past a quote's expiry while finality is pending", async () => {
  mocks.post.mockResolvedValue({
    data: { ...intent, expiresAt: new Date(Date.now() - 1000).toISOString() },
  });
  const view = renderHook(() => useEvmPaymentFlow());
  await act(() => view.result.current.pay(props));
  expect(mocks.send).not.toHaveBeenCalled();
  expect(view.result.current.error).toMatch(/expired/);
  expect(readEvmAttempt()).toBeTruthy();
});
it("blocks EVM while a Solana cinema creation may still hold seats", async () => {
  saveCinemaCheckoutAttempt(
    {
      cinemaCheckout: true,
      customer: props.customer,
      lineItems: [{ productId: 1, quantity: 1, seatIds: ["A1"] }],
      paymentMethod: "USDC",
    },
    "solana-held-key",
  );
  const view = renderHook(() => useEvmPaymentFlow());
  await act(() => view.result.current.pay(props));
  expect(mocks.post).not.toHaveBeenCalled();
  expect(mocks.send).not.toHaveBeenCalled();
  expect(view.result.current.error).toMatch(/Solana cinema/);
});
it("preserves cinema admission and assigned seats in the EVM quote", () => {
  const cinema = { movieTitle: "Film", startsAt: "2030-01-01T16:30:00Z" };
  const parsed = evmIntentSchema.parse({
    ...intent,
    catalogItems: [
      {
        ...intent.catalogItems[0],
        admissionKind: "CINEMA",
        cinema,
        seatIds: ["A1"],
      },
    ],
  });
  expect(parsed.catalogItems[0]).toMatchObject({
    admissionKind: "CINEMA",
    cinema,
    seatIds: ["A1"],
  });
});
