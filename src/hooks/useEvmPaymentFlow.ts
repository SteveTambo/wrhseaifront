import { useCallback, useEffect, useRef, useState } from "react";
import { useDispatch } from "react-redux";
import { readEvmAttempt, type EvmAttempt } from "../lib/evmPending";
import type { EvmIntent } from "../api/multichainApi";
import { recoverEvmPayment } from "./evmPaymentRecovery";
import useEvmPaymentAction from "./useEvmPaymentAction";
import {
  evmPaymentStage,
  messageFor,
  type Completed,
  type PaymentStage,
} from "./evmPaymentModel";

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
      if (state === "pending")
        setError(
          "The previous payment is still active. Retry or wait for its confirmed expiry before changing chains.",
        );
      return state === "expired" || state === "rejected";
    } catch (error) {
      setError(messageFor(error));
      return false;
    } finally {
      busy.current = false;
      setLoading(false);
    }
  };

  useEffect(() => {
    const check = async () => {
      const attempt = readEvmAttempt();
      if (!attempt || busy.current) return;
      busy.current = true;
      try {
        await recover(attempt);
      } catch (error) {
        setError(messageFor(error));
      } finally {
        busy.current = false;
      }
    };
    void check();
    const timer = setInterval(() => void check(), 15000);
    return () => clearInterval(timer);
  }, [recover]);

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
    reset: () => {
      setError(null);
      setStage(null);
      setCompletedOrder(null);
    },
  };
}
