export type BuiltPaymentTransaction = {
  intentId: string;
  orderId: string;
  transaction: string;
  breakdown?: { total?: number };
};

export const createPaymentAttempt = () => {
  const attempt = {
    idempotencyKeyRef: { current: null as string | null },
    checkoutTokenRef: { current: null as string | null },
    checkoutFingerprintRef: { current: null as string | null },
    builtTransactionRef: {
      current: null as BuiltPaymentTransaction | null,
    },
    submissionRef: { current: false },
    intentExpiryRef: { current: undefined as string | undefined },
    reuseKeyFor(fingerprint: string): string | null {
      return this.checkoutFingerprintRef.current === fingerprint
        ? this.idempotencyKeyRef.current
        : null;
    },
    reset(): void {
      this.idempotencyKeyRef.current = null;
      this.checkoutTokenRef.current = null;
      this.checkoutFingerprintRef.current = null;
      this.builtTransactionRef.current = null;
      this.intentExpiryRef.current = undefined;
    },
  };
  return attempt;
};
