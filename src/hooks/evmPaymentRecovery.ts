import { http } from "../api/httpClient";
import i18n from "../i18n";
import {
  evmIntentSchema,
  getEvmCheckoutStatus,
  type EvmIntent,
} from "../api/multichainApi";
import { recordOrder } from "../api/storeApi";
import { resetCart } from "../redux/cartReducer";
import {
  clearEvmAttempt,
  definitelyUnsentEvmAttempt,
  locallyUnsentEvmAttempt,
  readEvmAttempt,
  saveEvmAttempt,
  type EvmAttempt,
} from "../lib/evmPending";
import { isUnstartedCheckoutRejection } from "../lib/checkoutCreation";
import { PAYMENT_REQUEST_TIMEOUT_MS } from "../lib/paymentRequestTimeout";
import type { Completed } from "./evmPaymentModel";
import type { Dispatch, UnknownAction } from "redux";

type RecoveryState = "completed" | "expired" | "pending" | "rejected";
export const isAbandonableEvmAttempt = async (attempt: EvmAttempt) => {
  if (
    !attempt.intent ||
    Date.parse(attempt.intent.expiresAt) > Date.now() ||
    attempt.signature ||
    attempt.batch ||
    Object.keys(attempt.sent || {}).length
  )
    return false;
  try {
    const progress = await getEvmCheckoutStatus(attempt.intent);
    return (
      progress.status === "expired" &&
      progress.safeToReplace === true &&
      progress.deferred !== true &&
      Array.isArray(progress.legs) &&
      progress.legs.length === attempt.intent.transfers.length &&
      !progress.legs.some((leg) => leg.paid)
    );
  } catch {
    return false;
  }
};

/** True only when a definitely-unsent attempt has an explicit, complete no-payment status. */
export const quoteHasNoPayment = async (attempt: EvmAttempt) => {
  if (!definitelyUnsentEvmAttempt(attempt)) return false;
  if (!attempt.intent) return true;
  try {
    const progress = await getEvmCheckoutStatus(attempt.intent);
    if (
      progress.deferred === true ||
      !Array.isArray(progress.legs) ||
      progress.legs.length !== attempt.intent.transfers.length ||
      progress.status === "completed" ||
      progress.status === "funded" ||
      progress.status === "confirming" ||
      progress.status === "underpaid" ||
      (progress.status === "expired" && !progress.safeToReplace) ||
      progress.legs?.some((leg) => leg.paid)
    )
      return false;
    return progress.status === "pending" || progress.safeToReplace === true;
  } catch {
    return false;
  }
};

/**
 * The buyer asked to drop a saved attempt. Allow it when this browser never
 * handed the quote to a wallet, including when Arc status is rate-limited.
 * A chain that already shows money paid still blocks the clear.
 */
export async function canClearUnsentEvmAttempt(attempt: EvmAttempt) {
  if (!locallyUnsentEvmAttempt(attempt)) return false;
  if (!attempt.intent) return true;
  try {
    const progress = await getEvmCheckoutStatus(attempt.intent, undefined, {
      idempotent: false,
    });
    if (progress.deferred === true) return true;
    if (
      progress.success === true ||
      progress.status === "completed" ||
      progress.status === "funded" ||
      progress.status === "confirming" ||
      progress.status === "underpaid" ||
      progress.legs?.some((leg) => leg.paid)
    )
      return false;
    return true;
  } catch {
    return true;
  }
}

export const isNeverOfferedEvmAttempt = async (attempt: EvmAttempt) => {
  if (
    !attempt.intent ||
    attempt.beforeWallet !== true ||
    attempt.signature ||
    attempt.batch ||
    Object.keys(attempt.sent || {}).length
  )
    return false;
  try {
    const progress = await getEvmCheckoutStatus(attempt.intent);
    return (
      Array.isArray(progress.legs) &&
      progress.legs.length === attempt.intent.transfers.length &&
      !progress.legs.some((leg) => leg.paid)
    );
  } catch {
    return false;
  }
};

/**
 * Reads chain progress for a quote. A locally unsent attempt has not been
 * handed to a wallet, so a failed log read (Arc's 502 UNKNOWN_ERROR) must not
 * stop the buyer from confirming. A signature, batch, or sent leg still
 * requires a real answer before anything else is submitted.
 */
export async function readCheckoutProgress(
  attempt: EvmAttempt,
  intent: EvmIntent,
) {
  const unsent = locallyUnsentEvmAttempt(attempt);
  try {
    return await getEvmCheckoutStatus(
      intent,
      attempt.signature,
      unsent ? { idempotent: false } : undefined,
    );
  } catch (error) {
    const current = readEvmAttempt();
    if (current?.key === attempt.key) {
      return {
        intentId: intent.intentId,
        chain: intent.chain,
        status: "pending" as const,
        success: false as const,
        safeToReplace: false,
        deferred: true,
        signature: null,
        walletAddress: intent.payer,
        legs: intent.transfers.map(() => ({ paid: false })),
      };
    }
    throw error;
  }
}

type RecoverySetters = {
  dispatch: Dispatch<UnknownAction>;
  setRecordingOrder: (value: boolean) => void;
  setOrderRecordFailed: (value: boolean) => void;
  setQuote: (value: EvmIntent["breakdown"] | null) => void;
  setError: (value: string | null) => void;
  setCompletedOrder: (value: Completed | null) => void;
  setStage: (value: string | null) => void;
};

export const recoverEvmPayment = async (
  attempt: EvmAttempt,
  {
    dispatch,
    setRecordingOrder,
    setOrderRecordFailed,
    setQuote,
    setError,
    setCompletedOrder,
    setStage,
  }: RecoverySetters,
): Promise<RecoveryState> => {
  if (attempt.unreadable)
    throw new Error(i18n.t("ui.evmPaymentRecovery.yourSavedPaymentCouldNot"));
  const stillCurrent = () => readEvmAttempt()?.key === attempt.key;
  if (!attempt.intent) {
    let data;
    try {
      ({ data } = await http.post(
        "/webthree/create-payment-intent",
        {
          ...attempt.request,
          idempotencyKey: attempt.key,
          ...(attempt.replaces ? { replacesAttemptKey: attempt.replaces } : {}),
        },
        { timeout: PAYMENT_REQUEST_TIMEOUT_MS, idempotent: true },
      ));
    } catch (error) {
      if (!isUnstartedCheckoutRejection(error)) throw error;
      clearEvmAttempt();
      setQuote(null);
      setError(
        error instanceof Error
          ? error.message
          : i18n.t("ui.evmPaymentRecovery.paymentCouldNotBeChecked"),
      );
      return "rejected";
    }
    if (!stillCurrent()) return "rejected";
    attempt.intent = evmIntentSchema.parse(data);
    saveEvmAttempt(attempt);
  }
  if (!stillCurrent()) return "rejected";
  const intent = attempt.intent;
  setQuote(intent.breakdown);
  const result = await readCheckoutProgress(attempt, intent);
  if (
    result.success === true &&
    (result.status === "completed" ||
      (intent.paymentMode === "arc-escrow" && result.status === "funded")) &&
    result.signature
  ) {
    setRecordingOrder(true);
    setOrderRecordFailed(false);
    try {
      const saved = await recordOrder({
        checkoutToken: intent.checkoutToken,
        externalOrderId: intent.intentId,
        productIds: intent.catalogItems.map((item) => item.productId),
        items: intent.catalogItems,
        paymentMethod: "USDC",
      });
      const receipt: Completed = {
        intentId: intent.intentId,
        orderId: intent.intentId,
        checkoutToken: intent.checkoutToken,
        date: new Date(),
        paymentMethod: "USDC",
        paymentChain: intent.chain,
        txSignature: result.signature,
        walletAddress: result.walletAddress,
        customer: attempt.request.customer as Record<string, unknown>,
        items: intent.catalogItems,
        totals: {
          subtotal: intent.breakdown.netAmount,
          vat: intent.breakdown.vatAmount,
          fee: intent.breakdown.transactionFee,
          total: intent.breakdown.total,
        },
        ...saved,
      };
      clearEvmAttempt();
      setQuote(null);
      setCompletedOrder(receipt);
      dispatch(resetCart());
      setStage(null);
      setError(null);
      return "completed";
    } catch (error) {
      setOrderRecordFailed(true);
      throw error;
    } finally {
      setRecordingOrder(false);
    }
  }
  if (
    result.status === "refunded" ||
    (result.safeToReplace === true && result.status === "expired")
  ) {
    clearEvmAttempt();
    setQuote(null);
    return "expired";
  }
  if (result.status === "underpaid")
    throw new Error(i18n.t("ui.evmPaymentRecovery.thisPaymentIsClosedAnd"));
  return "pending";
};
