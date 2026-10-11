import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { saveEvmAttempt, readEvmAttempt } from "../lib/evmPending";
import { evmIntentSchema } from "../api/multichainApi";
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
  // The wallet reports each submitted transfer, as the real one does.
  mocks.send.mockImplementation(
    async (_intent, legsArg, _sent, _stage, onSent) => {
      const legs = /** @type {number[]} */ (legsArg);
      legs.forEach((index) => onSent(index, "0xpaid"));
      return legs.map(() => "0xpaid");
    },
  );
  mocks.record.mockResolvedValue({
    id: "order-1",
    tickets: [{ code: "code-1" }],
  });
  mocks.status.mockResolvedValue(settled);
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
      .mockResolvedValueOnce({
        success: false,
        status: "pending",
        safeToReplace: false,
        legs: [{ paid: false }],
      })
      .mockResolvedValueOnce({
        success: false,
        status: "pending",
        safeToReplace: false,
        legs: [{ paid: false }],
      })
      .mockResolvedValue(settled);
    const { result } = renderHook(() => useEvmPaymentFlow());
    await waitFor(() => expect(mocks.status).toHaveBeenCalled());
    await act(() => result.current.pay(props));
    expect(mocks.post).toHaveBeenCalledTimes(1);
    expect(mocks.post.mock.calls[0][1].idempotencyKey).not.toBe("old-attempt");
    expect(mocks.send).toHaveBeenCalledTimes(1);
  });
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
    mocks.status.mockResolvedValue({
      success: false,
      status: "pending",
      safeToReplace: false,
      legs: [{ paid: false }],
    });
    const { result } = renderHook(() => useEvmPaymentFlow());
    await waitFor(() => expect(mocks.status).toHaveBeenCalled());
    await act(() => result.current.pay(props));
    expect(mocks.status.mock.calls.length).toBeGreaterThan(1);
    expect(mocks.post).not.toHaveBeenCalled();
    expect(readEvmAttempt()?.key).toBe("old-attempt");
  });
  it("a failure before anything reached the wallet is reported at once, never as a payment in flight", async () => {
    mocks.status.mockResolvedValue({
      success: false,
      status: "pending",
      safeToReplace: false,
      legs: [{ paid: false }],
    });
    mocks.send.mockRejectedValue(
      Object.assign(
        new Error(
          "Your wallet has 8.24 USDC on Base Sepolia but this payment needs 23.52.",
        ),
        { notSent: true },
      ),
    );
    const { result } = renderHook(() => useEvmPaymentFlow());
    const stages = [];
    const before = mocks.status.mock.calls.length;
    await act(async () => {
      const done = result.current.pay(props);
      stages.push(result.current.stage);
      await done;
    });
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
});
