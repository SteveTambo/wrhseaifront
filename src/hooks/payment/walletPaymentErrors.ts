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

/**
 * A build refused because of the paying wallet (not enough of the token or of
 * SOL for the network fee, or no token account), not because of the intent.
 * The intent is still good: the buyer needs to fund the wallet or use another
 * one, so the payment service's own message is shown and the intent is kept,
 * instead of being thrown away as an expired attempt.
 */
export function isWalletFundingRefusal(error: PaymentError): boolean {
  const body = error.response?.data;
  const code = body?.error?.details?.code || body?.error?.code;
  if (code === "INSUFFICIENT_SOL") return true;
  const message = String(body?.error?.message || body?.message || "");
  return /insufficient .*balance|no \w+ token account|needs a small amount of SOL/i.test(
    message,
  );
}

// A token the store has not set up (HBX without an HBX mint): a new intent
// would be refused the same way, so it is not a dead attempt either.
const METHOD_UNAVAILABLE =
  /unsupported payment method|not configured|not available/i;

/**
 * The payment service refused to build for the intent itself (already built
 * by a QR scan or another tab, bound to another wallet or token, expired), so
 * the next attempt needs a fresh intent. Every payment journey (checkout,
 * donations, fees) uses this one rule.
 */
export function isIntentBuildRefusal(error: PaymentError): boolean {
  if (error.response?.status !== 400 || isWalletFundingRefusal(error))
    return false;
  const body = error.response?.data;
  return !METHOD_UNAVAILABLE.test(
    String(body?.error?.message || body?.message || ""),
  );
}

/** Common wallet and Solana failures shared by checkout, donations, and fees. */
export function walletPaymentFailureMessage(
  error: PaymentError,
): string | null {
  const code = error.response?.data?.error?.details?.code;
  const serverMessage =
    error.response?.data?.error?.message || error.response?.data?.message;
  if (code === "INSUFFICIENT_SOL") {
    return (
      serverMessage || i18n.t("ui.walletPaymentErrors.solNeededForNetworkFee")
    );
  }
  if (error.code === "SOLANA_TRANSACTION_FAILED") {
    return i18n.t("ui.walletPaymentErrors.transactionFailed");
  }
  if (error.code === 4001)
    return i18n.t("ui.walletPaymentErrors.transactionCancelled");
  if (error.paymentStage === "sign") {
    return i18n.t("ui.walletPaymentErrors.couldNotSign");
  }
  if (error.paymentStage === "blockhash") {
    return i18n.t("ui.walletPaymentErrors.approvalTimedOut");
  }
  return null;
}

export async function handleWalletPaymentError(
  caughtError: unknown,
  context: Context,
  dependencies: Dependencies,
): Promise<void> {
  const error: PaymentError = asPaymentError(caughtError);
  const details = {
    status: error.response?.status,
    code: error.code,
    message: error.message,
  };
  if (context.signatureToVerify) {
    console.warn(
      "Payment submitted; confirmation or checkout completion needs attention:",
      details,
    );
  } else {
    console.error("Payment error:", details);
  }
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
      (context.buildRefused && isIntentBuildRefusal(error))) &&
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
      i18n.t("ui.walletPaymentErrors.paymentFailed", {
        message: error.message || i18n.t("ui.walletPaymentErrors.unknownError"),
      }),
    );
  }
}
