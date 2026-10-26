import { beforeEach, describe, expect, it, vi } from "vitest";

const unpaid = vi.hoisted(() => vi.fn());
vi.mock("../../lib/intentUnpaid", () => ({ isIntentUnpaid: unpaid }));

import { handleDonationPaymentError } from "./donationPaymentErrors";

const deps = () => ({
  setIntentId: vi.fn(),
  idempotencyKeyRef: { current: "key" as string | null },
  checkoutTokenRef: { current: "token" as string | null },
  intentFingerprintRef: { current: "fp" as string | null },
  builtTransactionRef: { current: {} as unknown },
  showError: vi.fn(),
});
const refused = (message: string) => ({
  response: { status: 400, data: { error: { message } } },
});

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  unpaid.mockResolvedValue(true);
});

// Regression: a donation build refused for the intent itself kept the same
// intent, so every retry hit the same refusal.
describe("handleDonationPaymentError", () => {
  it("drops an unpaid intent whose build was refused", async () => {
    const d = deps();
    await handleDonationPaymentError(
      refused("A transaction was already issued for this payment intent."),
      {
        signatureToVerify: null,
        attemptedIntentId: "donation-intent",
        registrationRefused: false,
        buildRefused: true,
      },
      d,
    );
    expect(d.setIntentId).toHaveBeenCalledWith(null);
    expect(d.idempotencyKeyRef.current).toBeNull();
  });

  it("keeps the intent and shows the wallet's own problem otherwise", async () => {
    const d = deps();
    await handleDonationPaymentError(
      refused("Insufficient USDC balance. Order total is ~10.0000."),
      {
        signatureToVerify: null,
        attemptedIntentId: "donation-intent",
        registrationRefused: false,
        buildRefused: false,
      },
      d,
    );
    expect(d.setIntentId).not.toHaveBeenCalled();
    expect(d.showError).toHaveBeenCalledWith(
      expect.stringMatching(/Insufficient USDC balance/),
    );
  });
});
