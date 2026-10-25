import type { Dispatch, SetStateAction } from "react";
import i18n from "../../i18n";
import type { AxiosError } from "axios";
import { getPaymentErrorMessage } from "../../lib/paymentError";
import { asPaymentError, type PaymentError } from "../../lib/paymentTypes";
import { clearPendingPayment } from "../../lib/pendingPayment";
import { isIntentUnpaid } from "../../lib/intentUnpaid";
import { createPaymentAttempt } from "../../lib/checkout/paymentAttempt";
import type { PaymentMethod } from "./types";

type EligibilityStatus =
  "checking" | "approved" | "not_eligible" | "error" | null;
type PaymentAttempt = ReturnType<typeof createPaymentAttempt>;
type Dependencies = {
  attempt: PaymentAttempt;
  setPaymentError: (message: string) => void;
  setEligibilityStatus: Dispatch<SetStateAction<EligibilityStatus>>;
  setIntentId: Dispatch<SetStateAction<string | null>>;
  setCheckoutQuote: Dispatch<
    SetStateAction<
      | import("../../createPaymentIntent").PaymentIntentResponse["breakdown"]
      | null
    >
  >;
};
type Context = {
  signatureToVerify: string | null;
  attemptedIntentId: string | null;
  registrationRefused: boolean;
  /** The build-payment-transaction call was refused (400). */
  buildRefused?: boolean;
  paymentMethod: PaymentMethod;
};

/** Common wallet and Solana failures shared by checkout, donations, and fees. */
export function walletPaymentFailureMessage(
  error: PaymentError,
): string | null {
  const code = error.response?.data?.error?.details?.code;
  const serverMessage =
    error.response?.data?.error?.message || error.response?.data?.message;
  if (code === "INSUFFICIENT_SOL") {
    return (
      serverMessage ||
      "Your wallet needs a small amount of SOL (about $0.01 worth) to cover the Solana network fee. Add some and try again."
    );
  }
  if (error.code === "SOLANA_TRANSACTION_FAILED") {
    return "The transaction failed on the Solana network. No payment was completed.";
  }
  if (error.code === 4001) return "Transaction cancelled.";
  if (error.paymentStage === "sign") {
    return "Could not sign the transaction. Please try again.";
  }
  if (error.paymentStage === "blockhash") {
    return "That approval took too long. Please try again.";
  }
  return null;
}

export async function handleWalletPaymentError(
  caughtError: unknown,
  context: Context,
  dependencies: Dependencies,
): Promise<void> {
  const error: PaymentError = asPaymentError(caughtError);
  console.error("Payment error:", {
    status: error.response?.status,
    code: error.code,
  });
  if (error.response?.status === 403) {
    const message = getPaymentErrorMessage(error as unknown as AxiosError);
    dependencies.setEligibilityStatus(
      /not eligible/i.test(message) ? "not_eligible" : "error",
    );
  } else {
    dependencies.setEligibilityStatus((status) =>
      status === "checking" ? null : status,
    );
  }

  if (context.signatureToVerify) {
    dependencies.setPaymentError(
      i18n.t("ui.walletPaymentErrors.yourPaymentMayHaveBeen"),
    );
    return;
  }
  if (
    (context.registrationRefused ||
      (context.buildRefused && context.paymentMethod !== "HBX")) &&
    context.attemptedIntentId &&
    (await isIntentUnpaid(context.attemptedIntentId))
  ) {
    dependencies.setIntentId(null);
    dependencies.setCheckoutQuote(null);
    dependencies.attempt.checkoutTokenRef.current = null;
    dependencies.attempt.idempotencyKeyRef.current = null;
    dependencies.attempt.checkoutFingerprintRef.current = null;
    dependencies.attempt.builtTransactionRef.current = null;
    dependencies.setPaymentError(
      i18n.t("ui.walletPaymentErrors.thatPaymentAttemptExpiredPress"),
    );
    return;
  }
  if (
    context.paymentMethod === "HBX" &&
    error.response?.config?.url?.includes("build-payment-transaction")
  ) {
    dependencies.setPaymentError(
      getPaymentErrorMessage(error as unknown as AxiosError),
    );
    return;
  }

  const serverMessage =
    error.response?.data?.error?.message ||
    error.response?.data?.message ||
    null;
  const walletFailure = walletPaymentFailureMessage(error);
  if (walletFailure) {
    if (error.code === "SOLANA_TRANSACTION_FAILED") {
      clearPendingPayment("checkout");
    }
    dependencies.setPaymentError(walletFailure);
  } else if (serverMessage) {
    dependencies.setPaymentError(serverMessage);
  } else {
    dependencies.setPaymentError(
      `Payment failed: ${error.message || "Unknown error"}`,
    );
  }
}
