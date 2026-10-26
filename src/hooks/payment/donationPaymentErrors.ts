import type { Dispatch, MutableRefObject, SetStateAction } from "react";
import i18n from "../../i18n";
import { asPaymentError } from "../../lib/paymentTypes";
import { clearPendingPayment } from "../../lib/pendingPayment";
import { isIntentUnpaid } from "../../lib/intentUnpaid";
import { walletPaymentFailureMessage } from "./walletPaymentErrors";

type Context = {
  signatureToVerify: string | null;
  attemptedIntentId: string | null;
  registrationRefused: boolean;
  /** The build was refused for the intent itself (not the wallet's funds). */
  buildRefused?: boolean;
};
type Dependencies = {
  owner?: string;
  setIntentId: Dispatch<SetStateAction<string | null>>;
  idempotencyKeyRef: MutableRefObject<string | null>;
  checkoutTokenRef: MutableRefObject<string | null>;
  intentFingerprintRef: MutableRefObject<string | null>;
  builtTransactionRef: MutableRefObject<unknown | null>;
  showError: (message: string) => void;
};

export async function handleDonationPaymentError(
  caughtError: unknown,
  context: Context,
  dependencies: Dependencies,
): Promise<void> {
  const error = asPaymentError(caughtError);
  console.error("Donation payment error:", {
    status: error.response?.status,
    code: error.code,
  });
  if (context.signatureToVerify) {
    dependencies.showError(i18n.t("donate.errors.mayHaveBeenSent"));
    return;
  }
  if (
    (context.registrationRefused || context.buildRefused) &&
    context.attemptedIntentId &&
    (await isIntentUnpaid(context.attemptedIntentId))
  ) {
    dependencies.setIntentId(null);
    dependencies.idempotencyKeyRef.current = null;
    dependencies.checkoutTokenRef.current = null;
    dependencies.intentFingerprintRef.current = null;
    dependencies.builtTransactionRef.current = null;
    dependencies.showError(i18n.t("donate.errors.attemptExpired"));
    return;
  }

  const walletFailure = walletPaymentFailureMessage(error);
  if (error.code === "SOLANA_TRANSACTION_FAILED") {
    clearPendingPayment("donation");
  }
  dependencies.showError(
    walletFailure ||
      error.response?.data?.message ||
      error.response?.data?.error?.message ||
      i18n.t("donate.errors.paymentFailed"),
  );
}
