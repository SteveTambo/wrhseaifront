import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { saveEvmAttempt, readEvmAttempt } from "../../../src/lib/evmPending";
import { evmIntentSchema } from "../../../src/api/multichainApi";
const mocks = vi.hoisted(() => ({
  post: vi.fn(),
  status: vi.fn(),
  record: vi.fn(),
  send: vi.fn(),
  idle: vi.fn(),
  dispatch: vi.fn(),
}));
vi.mock("react-redux", () => ({ useDispatch: () => mocks.dispatch }));
vi.mock("../../../src/api/httpClient", () => ({ http: { post: mocks.post } }));
vi.mock("../../../src/api/storeApi", () => ({ recordOrder: mocks.record }));
vi.mock("../../../src/api/multichainApi", async (importOriginal) => ({
  ...(await importOriginal()),
  getEvmCheckoutStatus: mocks.status,
}));
vi.mock("../../../src/lib/evmWallet", () => ({
  sendEvmTransfers: mocks.send,
  waitUntilWalletIdle: mocks.idle,
}));
import useEvmPaymentFlow from "../../../src/hooks/useEvmPaymentFlow";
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
it("CONFIRMED: rejected seats remain the only retry even after cart edit and remount", async () => {
  const conflict = Object.assign(new Error("Some seats were taken. Pick again."), {
    response: { status: 409, data: { error: { code: "CINEMA_SEAT_TAKEN" } } }
  });
  mocks.post.mockRejectedValue(conflict);
  const a = { ...props, products: [{ ...props.products[0], admissionKind: "CINEMA", seatIds: ["A1"] }] };
  const first = renderHook(() => useEvmPaymentFlow());
  await act(() => first.result.current.pay(a));
  const key = readEvmAttempt().key;
  await act(() => first.result.current.pay({ ...a, products: [{ ...a.products[0], seatIds: ["B1"] }] }));
  expect(mocks.post.mock.calls).toHaveLength(2);
  expect(mocks.post.mock.calls.every(([, b]) => b.idempotencyKey === key && b.lineItems[0].seatIds[0] === "A1")).toBe(true);
  expect(mocks.send).not.toHaveBeenCalled();
  first.unmount();
  const second = renderHook(() => useEvmPaymentFlow());
  await waitFor(() => expect(second.result.current.error).toMatch(/seats were taken/));
  expect(mocks.post.mock.calls[2][1].lineItems[0].seatIds).toEqual(["A1"]);
  second.unmount();
});
it.each(["underpaid", "refunded"])("CONFIRMED: pay sends more funds to a closed %s intent", async status => {
  saveEvmAttempt({ key: "already-offered-key", fingerprint: JSON.stringify({}), request: props, intent, signature: "0xprevious" });
  // Use the current fingerprint so the guard for a *changed* cart cannot hide the missing status guard.
  const request = { checkoutProtocol: 1, customer: { ...props.customer, country: "KE" }, lineItems: [{ productId: 1, quantity: 1 }], walletAddress: payer, paymentChain: "evm:8453", paymentMethod: "USDC" };
  saveEvmAttempt({ key: "already-offered-key", fingerprint: JSON.stringify(request), request, intent, signature: "0xprevious" });
  mocks.status.mockResolvedValue({ success: false, status, safeToReplace: false, legs: [{ paid: true }, { paid: false }, { paid: false }] });
  mocks.send.mockRejectedValue(Object.assign(new Error("probe stops before real wallet"), { notSent: true }));
  const view = renderHook(() => useEvmPaymentFlow());
  await waitFor(() => expect(mocks.status).toHaveBeenCalled());
  await act(() => view.result.current.pay(props));
  expect(mocks.send).toHaveBeenCalledOnce();
  expect(mocks.send.mock.calls[0][1]).toEqual([1, 2]);
  expect(readEvmAttempt().key).toBe("already-offered-key");
  view.unmount();
});
it("CONFIRMED: EVM catalog parsing silently strips cinema and assigned seats", () => {
  const parsed = evmIntentSchema.parse({ ...intent, catalogItems: [{ ...intent.catalogItems[0], admissionKind: "CINEMA", cinema: { movieTitle: "Film" }, seatIds: ["A1"] }] });
  expect(parsed.catalogItems[0].seatIds).toBeUndefined();
  expect(parsed.catalogItems[0].cinema).toBeUndefined();
  expect(parsed.catalogItems[0].admissionKind).toBeUndefined();
});
