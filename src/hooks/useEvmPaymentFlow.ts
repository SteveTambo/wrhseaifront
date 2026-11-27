import { useCallback, useEffect, useRef, useState } from "react";
import i18n from "../i18n";
import { useDispatch } from "react-redux";
import {
  clearEvmAttempt,
  readEvmAttempt,
  type EvmAttempt,
} from "../lib/evmPending";
import type { EvmIntent } from "../api/multichainApi";
import { recoverEvmPayment } from "./evmPaymentRecovery";
import useEvmPaymentAction from "./useEvmPaymentAction";
import { isNeverOfferedEvmAttempt } from "./evmPaymentRecovery";
import { startEvmRecoveryPolling } from "./evmRecoveryPolling";
import {
  evmPaymentStage,
  messageFor,
  type Completed,
  type PaymentStage,
} from "./evmPaymentModel";

/** Whether anything has gone to the chain for this attempt (poll quickly). */
const isSentEvmAttempt = (attempt: EvmAttempt) =>
  Boolean(
    attempt.signature ||
    attempt.batch ||
    Object.keys(attempt.sent || {}).length,
  );

export { evmPaymentStage };
export type { Completed, PaymentStage };

export default function useEvmPaymentFlow() {
  const dispatch = useDispatch();
  const [loading, setLoading] = useState(false),
    [recordingOrder, setRecordingOrder] = useState(false);
  const [error, setError] = useState<string | null>(null),
    [stage, setStage] = useState<string | null>(null);
  const [completedOrder, setCompletedOrder] = useState<Completed | null>(null);
  const [quote, setQuote] = useState<EvmIntent["breakdown"] | null>(null);
  const [orderRecordFailed, setOrderRecordFailed] = useState(false);
  const busy = useRef(false);
  const recover = useCallback(
    (attempt: EvmAttempt) =>
      recoverEvmPayment(attempt, {
        dispatch,
        setRecordingOrder,
        setOrderRecordFailed,
        setQuote,
        setError,
        setCompletedOrder,
        setStage,
      }),
    [dispatch],
  );

  const checkBeforeSwitch = async () => {
    if (busy.current) return false;
    const attempt = readEvmAttempt();
    if (!attempt) return true;
    busy.current = true;
    setLoading(true);
    try {
      const state = await recover(attempt);
      if (state === "pending") {
        if (await isNeverOfferedEvmAttempt(attempt)) {
          clearEvmAttempt();
          setQuote(null);
          setError(null);
          return true;
        }
        setError(i18n.t("ui.useEvmPaymentFlow.thePreviousPaymentIsStill"));
        return false;
      }
      return state === "expired" || state === "rejected";
    } catch (error) {
      setError(messageFor(error));
      return false;
    } finally {
      busy.current = false;
      setLoading(false);
    }
  };

  useEffect(
    () =>
      startEvmRecoveryPolling(async () => {
        const attempt = readEvmAttempt();
        if (!attempt) return "idle";
        // An unreadable record never heals by polling; the buyer is told once.
        if (attempt.unreadable) {
          setError(i18n.t("ui.evmPaymentRecovery.yourSavedPaymentCouldNot"));
          return "stop";
        }
        if (busy.current) return "inflight";
        busy.current = true;
        try {
          const state = await recover(attempt);
          if (state !== "pending") return "idle";
          return isSentEvmAttempt(attempt) ? "inflight" : "idle";
        } catch (error) {
          setError(messageFor(error));
          return "error";
        } finally {
          busy.current = false;
        }
      }),
    [recover],
  );

  const pay = useEvmPaymentAction({
    busy,
    dispatch,
    recover,
    setLoading,
    setError,
    setStage,
    setQuote,
  });
  const retrySaveOrder = () => {
    void checkBeforeSwitch();
  };
  return {
    loading,
    error,
    eligibilityStatus: null,
    stage,
    // Non-null while a payment is in progress, like usePaymentFlow's paymentStage.
    paymentStage: loading ? (evmPaymentStage(stage) ?? "preparing") : null,
    recordingOrder,
    completedOrder,
    orderRecordFailed,
    txSignature: completedOrder?.txSignature || null,
    checkoutQuote: quote,
    pay,
    checkBeforeSwitch,
    retrySaveOrder,
    showError: setError,
    // The quote belongs to the cart it was priced for.
    clearQuote: () => setQuote(null),
    reset: () => {
      setError(null);
      setStage(null);
      setCompletedOrder(null);
      setQuote(null);
    },
  };
}
