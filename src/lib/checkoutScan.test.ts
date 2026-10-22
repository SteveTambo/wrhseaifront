import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createIvanaCheckout: vi.fn(),
  getPaymentIntent: vi.fn(),
  connection: {
    getLatestBlockhash: vi.fn(),
    getBlockHeight: vi.fn(),
    getSignaturesForAddress: vi.fn(),
  },
}));
vi.mock("./solanaConnection", () => ({
  createSolanaConnection: async () => mocks.connection,
}));
vi.mock("@habix/ivana-checkout", () => ({
  createIvanaCheckout: mocks.createIvanaCheckout,
  solanaPayReference: async () => "11111111111111111111111111111111",
}));
vi.mock("../config", () => ({
  config: { paymentsApiUrl: "https://payments.test/api" },
}));

import {
  canReplaceCheckoutScan,
  clearCheckoutScan,
  createScanCheckout,
  readCheckoutScan,
  saveCheckoutScan,
} from "./checkoutScan";
import type { PendingCheckoutScan } from "./checkoutScan";

const payment = (): PendingCheckoutScan => ({
  intentId: "scan-intent",
  checkoutToken: "token",
  paymentMethod: "USDC",
  expiresAt: new Date(Date.now() - 1000).toISOString(),
  order: {
    intentId: "scan-intent",
    checkoutToken: "token",
    orderId: "scan-intent",
    date: new Date().toISOString(),
    paymentMethod: "USDC" as const,
    customer: {},
    items: [],
    totals: { subtotal: 1, vat: 0, fee: 0, total: 1 },
  },
  quote: null,
});

beforeEach(() => {
  vi.resetAllMocks();
  sessionStorage.clear();
  mocks.createIvanaCheckout.mockReturnValue({
    getPaymentIntent: mocks.getPaymentIntent,
  });
  mocks.getPaymentIntent.mockRejectedValue(
    Object.assign(new Error("expired"), { status: 404 }),
  );
  mocks.connection.getLatestBlockhash.mockResolvedValue({
    lastValidBlockHeight: 100,
  });
  mocks.connection.getBlockHeight.mockResolvedValue(101);
  mocks.connection.getSignaturesForAddress.mockResolvedValue([]);
});

describe("checkout scan persistence and retry safety", () => {
  it("uses the configured payments service rather than the SDK default", async () => {
    await createScanCheckout();
    expect(mocks.createIvanaCheckout).toHaveBeenCalledWith({
      connection: mocks.connection,
      baseUrl: "https://payments.test/api",
    });
  });
  it("round-trips an unsigned scan independently of signed payment records", () => {
    const scan = payment();
    sessionStorage.setItem("wrhse.pending-payment.checkout", "signed-payment");
    expect(saveCheckoutScan(scan)).toBe(true);
    expect(readCheckoutScan()).toEqual(scan);
    clearCheckoutScan();
    expect(readCheckoutScan()).toBeNull();
    expect(sessionStorage.getItem("wrhse.pending-payment.checkout")).toBe(
      "signed-payment",
    );
  });
  it.each([
    "{",
    "null",
    "{}",
    JSON.stringify({ ...payment(), expiresAt: "bad" }),
    JSON.stringify({ ...payment(), paymentMethod: "SOL" }),
  ])("ignores malformed saved state %s", (raw) => {
    sessionStorage.setItem("wrhse.pending-payment.checkout-scan", raw);
    expect(readCheckoutScan()).toBeNull();
  });
  it("does not replace a QR while it can still be scanned", async () => {
    expect(
      await canReplaceCheckoutScan({
        ...payment(),
        expiresAt: new Date(Date.now() + 10000).toISOString(),
      }),
    ).toBe(false);
    expect(mocks.getPaymentIntent).not.toHaveBeenCalled();
  });
  it("persists an expiry boundary and waits until the chain finalizes past it", async () => {
    const scan = payment();
    saveCheckoutScan(scan);
    expect(await canReplaceCheckoutScan(scan)).toBe(false);
    expect(readCheckoutScan()?.expiryBlockHeight).toBe(100);
    mocks.connection.getBlockHeight.mockResolvedValue(100);
    expect(await canReplaceCheckoutScan(scan)).toBe(false);
    mocks.connection.getBlockHeight.mockResolvedValue(101);
    expect(await canReplaceCheckoutScan(scan)).toBe(true);
    expect(mocks.connection.getSignaturesForAddress).toHaveBeenCalledTimes(2);
  });
  it("keeps a settled intent protected even after the QR has expired", async () => {
    mocks.getPaymentIntent.mockResolvedValue({ status: "completed" });
    expect(await canReplaceCheckoutScan(payment())).toBe(false);
  });
  it("blocks replacement if a successful reference transaction exists", async () => {
    mocks.connection.getSignaturesForAddress.mockResolvedValue([
      { signature: "paid", err: null },
    ]);
    expect(
      await canReplaceCheckoutScan({ ...payment(), expiryBlockHeight: 100 }),
    ).toBe(false);
  });
  it("rechecks the reference to catch a payment that appeared during the service check", async () => {
    mocks.connection.getSignaturesForAddress
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ signature: "late", err: null }]);
    expect(
      await canReplaceCheckoutScan({ ...payment(), expiryBlockHeight: 100 }),
    ).toBe(false);
  });
  it("allows a failed on-chain attempt only after finalized expiry", async () => {
    mocks.connection.getSignaturesForAddress.mockResolvedValue([
      { signature: "failed", err: { InstructionError: [] } },
    ]);
    expect(
      await canReplaceCheckoutScan({ ...payment(), expiryBlockHeight: 100 }),
    ).toBe(true);
  });
  it("preserves protection when the service or RPC is unavailable", async () => {
    const scan = { ...payment(), expiryBlockHeight: 100 };
    saveCheckoutScan(scan);
    mocks.getPaymentIntent.mockRejectedValue(new Error("offline"));
    await expect(canReplaceCheckoutScan(scan)).rejects.toThrow("offline");
    expect(readCheckoutScan()).toEqual(scan);
  });
});
