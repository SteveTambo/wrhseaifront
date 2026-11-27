import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import {
  clearEvmAttempt,
  readEvmAttempt,
  saveEvmAttempt,
} from "../lib/evmPending";
import { evmIntentSchema } from "../api/multichainApi";

const mocks = vi.hoisted(() => ({
  status: vi.fn(),
  post: vi.fn(),
  dispatch: vi.fn(),
  send: vi.fn(),
  idle: vi.fn(),
}));

vi.mock("react-redux", () => ({ useDispatch: () => mocks.dispatch }));
vi.mock("../api/httpClient", () => ({ http: { post: mocks.post } }));
vi.mock("../api/storeApi", () => ({
  recordOrder: vi.fn(),
}));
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
  intentId: "evm:5042002:never-offered",
  checkoutToken: "private-checkout",
  chain: "evm:5042002",
  chainId: 5042002,
  payer,
  tokenIdentifier: payer,
  confirmationPolicy: "finalized",
  expiresAt: new Date(Date.now() + 600000).toISOString(),
  status: "pending",
  amountUnits: "5880000",
  transfers: [{ to: payer, amountUnits: "5880000" }],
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

beforeEach(() => {
  vi.resetAllMocks();
  clearEvmAttempt();
  mocks.status.mockResolvedValue({
    success: false,
    status: "pending",
    safeToReplace: false,
    legs: [{ paid: false }],
  });
});

it("allows a chain change when the wallet was never offered a payment", async () => {
  saveEvmAttempt({
    key: "never-offered",
    fingerprint: "current-cart",
    request: {},
    intent,
    beforeWallet: true,
  });
  const { result } = renderHook(() => useEvmPaymentFlow());
  await waitFor(() => expect(mocks.status).toHaveBeenCalled());
  let allowed = false;
  await act(async () => {
    allowed = await result.current.checkBeforeSwitch();
  });
  expect(allowed).toBe(true);
  expect(readEvmAttempt()).toBeNull();
  expect(result.current.error).toBeNull();
});
