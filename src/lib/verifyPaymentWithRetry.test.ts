import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ post: vi.fn() }));
vi.mock("../makePaymentsRequest", () => ({
  makePaymentsRequest: { post: mocks.post },
}));

import { verifyPaymentWithRetry } from "./verifyPaymentWithRetry";

const payload = {
  intentId: "intent-1",
  signature: "sig",
  walletAddress: "wallet",
  paymentMethod: "USDC",
};
const failure = (code: string) =>
  Object.assign(new Error(code), {
    response: { data: { error: { code } } },
  });

describe("verifyPaymentWithRetry", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    mocks.post.mockReset();
  });
  afterEach(() => vi.useRealTimers());

  it("waits while the network finalizes a confirmed payment, then returns the result", async () => {
    mocks.post
      .mockRejectedValueOnce(failure("TRANSACTION_NOT_FINALIZED"))
      .mockRejectedValueOnce(failure("TRANSACTION_NOT_FINALIZED"))
      .mockResolvedValueOnce({ data: { success: true, message: "ok" } });
    const done = verifyPaymentWithRetry(payload);
    await vi.advanceTimersByTimeAsync(5000);
    const result = await done;
    expect(mocks.post).toHaveBeenCalledTimes(3);
    expect(result.data.success).toBe(true);
  });

  it("gives up after about a minute so the buyer is told it is still being checked", async () => {
    mocks.post.mockRejectedValue(failure("TRANSACTION_NOT_FINALIZED"));
    const done = verifyPaymentWithRetry(payload);
    const settled = done.catch((error) => error);
    await vi.advanceTimersByTimeAsync(70_000);
    const error = await settled;
    expect(error.response.data.error.code).toBe("TRANSACTION_NOT_FINALIZED");
    expect(mocks.post).toHaveBeenCalledTimes(31);
  });

  it("still retries the short RPC-lag response and stops on other errors", async () => {
    mocks.post
      .mockRejectedValueOnce(failure("TRANSACTION_NOT_FOUND"))
      .mockResolvedValueOnce({ data: { success: true, message: "ok" } });
    const lagged = verifyPaymentWithRetry(payload);
    await vi.advanceTimersByTimeAsync(1000);
    await lagged;
    expect(mocks.post).toHaveBeenCalledTimes(2);

    mocks.post.mockReset();
    mocks.post.mockRejectedValue(failure("INTENT_ALREADY_CLAIMED"));
    await expect(verifyPaymentWithRetry(payload)).rejects.toMatchObject({
      message: "INTENT_ALREADY_CLAIMED",
    });
    expect(mocks.post).toHaveBeenCalledTimes(1);
  });
});
