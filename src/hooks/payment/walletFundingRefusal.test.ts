import { describe, expect, it } from "vitest";
import {
  isIntentBuildRefusal,
  isWalletFundingRefusal,
} from "./walletPaymentErrors";
import type { PaymentError } from "../../lib/paymentTypes";

const refusal = (message: string, code?: string) =>
  ({
    response: {
      status: 400,
      data: { error: { message, ...(code ? { details: { code } } : {}) } },
    },
  }) as unknown as PaymentError;

describe("isWalletFundingRefusal", () => {
  it("recognises a wallet that can't fund the payment", () => {
    expect(
      isWalletFundingRefusal(
        refusal("Insufficient USDC balance. Order total is ~150.0000."),
      ),
    ).toBe(true);
    expect(
      isWalletFundingRefusal(
        refusal("Wallet has no HBX token account -- nothing to pay with."),
      ),
    ).toBe(true);
    expect(isWalletFundingRefusal(refusal("", "INSUFFICIENT_SOL"))).toBe(true);
  });

  it("leaves refusals about the intent itself to the stale-attempt path", () => {
    for (const message of [
      "A transaction was already issued for this payment intent.",
      "This payment intent has expired. Please start a new checkout.",
      "Wallet does not match this payment intent.",
    ])
      expect(isWalletFundingRefusal(refusal(message))).toBe(false);
  });
});

// One rule for every journey (checkout, donations, fees, any token): only a
// refusal about the intent itself replaces it.
describe("isIntentBuildRefusal", () => {
  it("replaces intents that can't be built again", () => {
    for (const message of [
      "A transaction was already issued for this payment intent.",
      "Payment method does not match this payment intent.",
      "This payment intent has already been used or is invalid.",
    ])
      expect(isIntentBuildRefusal(refusal(message))).toBe(true);
  });

  it("keeps the intent for wallet funding and unavailable tokens", () => {
    for (const message of [
      "Insufficient HBX balance. Order total is ~30000.0000.",
      "Wallet has no HBX token account -- nothing to pay with.",
      'Unsupported payment method "HBX". Use "HBX", "USDC", or "USDT".',
      "HBX payments are not configured for this store.",
    ])
      expect(isIntentBuildRefusal(refusal(message))).toBe(false);
    expect(
      isIntentBuildRefusal({
        response: { status: 500, data: {} },
      } as unknown as PaymentError),
    ).toBe(false);
  });
});
