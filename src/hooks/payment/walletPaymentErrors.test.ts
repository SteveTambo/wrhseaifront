import { describe, expect, it, vi } from "vitest";
import { createPaymentAttempt } from "../../lib/checkout/paymentAttempt";
import { handleWalletPaymentError } from "./walletPaymentErrors";

describe("handleWalletPaymentError", () => {
  it("warns rather than logging a payment error after a signature exists", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const dependencies = {
      attempt: createPaymentAttempt(),
      setPaymentError: vi.fn(),
      setEligibilityStatus: vi.fn(),
      setIntentId: vi.fn(),
      setCheckoutQuote: vi.fn(),
    };

    await handleWalletPaymentError(
      new Error("Payment verification request timed out."),
      {
        signatureToVerify: "transaction-signature",
        attemptedIntentId: "intent-1",
        registrationRefused: false,
        paymentMethod: "USDC",
      },
      dependencies,
    );

    expect(warn).toHaveBeenCalledWith(
      "Payment submitted; confirmation or checkout completion needs attention:",
      expect.objectContaining({
        message: "Payment verification request timed out.",
      }),
    );
    expect(error).not.toHaveBeenCalled();
    expect(dependencies.setPaymentError).toHaveBeenCalled();

    warn.mockRestore();
    error.mockRestore();
  });
});
