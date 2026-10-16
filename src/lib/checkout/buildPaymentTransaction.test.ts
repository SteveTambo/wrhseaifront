import { beforeEach, describe, expect, it, vi } from "vitest";

const post = vi.fn();
vi.mock("../../makePaymentsRequest", () => ({
  makePaymentsRequest: { post: (...args: unknown[]) => post(...args) },
}));

import { buildPaymentTransaction } from "./buildPaymentTransaction";

describe("buildPaymentTransaction", () => {
  beforeEach(() => post.mockReset());

  it("uses the common buyer-fee request and associates the returned transaction with its intent", async () => {
    post.mockResolvedValue({
      data: { transaction: "serialized-tx", orderId: "order-7", total: 12 },
    });

    await expect(
      buildPaymentTransaction({
        intentId: "intent-3",
        walletAddress: "wallet-9",
        paymentMethod: "HBX",
      }),
    ).resolves.toEqual({
      intentId: "intent-3",
      transaction: "serialized-tx",
      orderId: "order-7",
      total: 12,
    });
    expect(post).toHaveBeenCalledWith("/webthree/build-payment-transaction", {
      intentId: "intent-3",
      walletAddress: "wallet-9",
      paymentMethod: "HBX",
      feeMode: "buyer",
    });
  });

  it("rejects build responses that do not contain a signable transaction", async () => {
    post.mockResolvedValue({ data: { orderId: "order-7" } });

    await expect(
      buildPaymentTransaction({
        intentId: "intent-3",
        walletAddress: "wallet-9",
        paymentMethod: "USDC",
      }),
    ).rejects.toThrow("The payment service returned no transaction to sign.");
  });
});
