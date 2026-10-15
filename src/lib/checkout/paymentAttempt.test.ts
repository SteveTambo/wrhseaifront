import { describe, expect, it } from "vitest";
import { createPaymentAttempt } from "./paymentAttempt";

describe("payment attempt state", () => {
  it("reuses the idempotency key only for the same checkout fingerprint", () => {
    const attempt = createPaymentAttempt();
    attempt.idempotencyKeyRef.current = "attempt-key";
    attempt.checkoutFingerprintRef.current = "fingerprint-a";

    expect(attempt.reuseKeyFor("fingerprint-a")).toBe("attempt-key");
    expect(attempt.reuseKeyFor("fingerprint-b")).toBeNull();
  });

  it("resets intent-scoped state but keeps the synchronous submit lock", () => {
    const attempt = createPaymentAttempt();
    attempt.idempotencyKeyRef.current = "attempt-key";
    attempt.checkoutTokenRef.current = "checkout-token";
    attempt.checkoutFingerprintRef.current = "fingerprint-a";
    attempt.builtTransactionRef.current = {
      intentId: "intent",
      orderId: "order",
      transaction: "tx",
    };
    attempt.intentExpiryRef.current = "2030-01-01T00:00:00Z";
    attempt.submissionRef.current = true;

    attempt.reset();

    expect(attempt.idempotencyKeyRef.current).toBeNull();
    expect(attempt.checkoutTokenRef.current).toBeNull();
    expect(attempt.checkoutFingerprintRef.current).toBeNull();
    expect(attempt.builtTransactionRef.current).toBeNull();
    expect(attempt.intentExpiryRef.current).toBeUndefined();
    expect(attempt.submissionRef.current).toBe(true);
  });
});
