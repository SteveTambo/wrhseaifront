import { useRef, useState } from "react";
import type { PaymentIntentResponse } from "../createPaymentIntent";
import { useDispatch } from "react-redux";
import { resetCart } from "../redux/cartReducer";
import { createPaymentAttempt } from "../lib/checkout/paymentAttempt";
import { showToast } from "../lib/toastStore";
import usePendingPaymentRecovery from "./usePendingPaymentRecovery";
import { clearCinemaCheckoutAttempt } from "../lib/cinemaCheckoutAttempt";
import { useOrderRecording } from "./payment/useOrderRecording";
import { usePaymentIntent } from "./payment/usePaymentIntent";
import { useScanPayment } from "./payment/useScanPayment";
import { useCheckoutScanFlow } from "./payment/useCheckoutScanFlow";
import { useWalletPayment } from "./payment/useWalletPayment";
import {
  usePaymentFlowState,
  type EligibilityStatus,
} from "./payment/usePaymentFlowState";

/** Buyer-paid checkout: create the intent, confirm it, then record the order. */
export default function usePaymentFlow() {
  const dispatch = useDispatch();

  const paymentState = usePaymentFlowState();
  const {
    loading,
    paymentStage,
    error,
    completedOrder,
    recordingOrder,
    orderRecordFailed,
    setLoading,
    setPaymentStage,
    setError,
    setCompletedOrder,
    setRecordingOrder,
    setOrderRecordFailed,
  } = paymentState;
  const [eligibilityStatus, setEligibilityStatus] =
    useState<EligibilityStatus>(null);
  const [txSignature, setTxSignature] = useState<string | null>(null);
  // Downstream payment calls are scoped to this server-created intent.
  const [intentId, setIntentId] = useState<string | null>(null);
  const [checkoutQuote, setCheckoutQuote] = useState<
    PaymentIntentResponse["breakdown"] | null
  >(null);
  // Reuse the key while this attempt has a known intent and transaction.
  const paymentAttempt = useRef(createPaymentAttempt()).current;
  const {
    idempotencyKeyRef,
    checkoutTokenRef,
    checkoutFingerprintRef,
    builtTransactionRef,
    submissionRef,
  } = paymentAttempt;

  const setPaymentError = (message: string) => {
    setError(message);
    showToast(message, "error");
  };

  const checkBeforePaying = usePendingPaymentRecovery({
    flow: "checkout",
    submissionRef,
    completedMessage:
      "Your previous payment went through, so your cart has been cleared. Your receipt will be emailed to you. Please don't pay again.",
    // The cart outlives a reload but the intent doesn't, so without this the
    // same cart could be paid a second time under a fresh idempotency key.
    onCompleted: () => {
      clearCinemaCheckoutAttempt();
      dispatch(resetCart());
      setIntentId(null);
      setCheckoutQuote(null);
      idempotencyKeyRef.current = null;
      checkoutTokenRef.current = null;
      checkoutFingerprintRef.current = null;
      builtTransactionRef.current = null;
    },
    onDiscard: () => {
      setIntentId(null);
      setCheckoutQuote(null);
      idempotencyKeyRef.current = null;
      checkoutTokenRef.current = null;
      checkoutFingerprintRef.current = null;
      builtTransactionRef.current = null;
    },
    setError,
    showError: setPaymentError,
  });

  const { retrySaveOrder, completeConfirmedCheckout } = useOrderRecording({
    completedOrder,
    setCompletedOrder,
    setRecordingOrder,
    setOrderRecordFailed,
    setTxSignature,
    setCheckoutQuote,
    resetCart: () => dispatch(resetCart()),
  });

  const ensurePaymentIntent = usePaymentIntent({
    intentId,
    checkoutQuote,
    setIntentId,
    setCheckoutQuote,
    setEligibilityStatus,
    setPaymentError,
    dispatch,
    attempt: paymentAttempt,
  });

  const scanFlow = useCheckoutScanFlow({
    submissionRef,
    setLoading,
    showError: setPaymentError,
    setEligibilityApproved: () => setEligibilityStatus("approved"),
    completeConfirmedCheckout,
  });

  const { scanPay, newScan, cancelScanPayment } = useScanPayment({
    attempt: paymentAttempt,
    scanFlow,
    checkBeforePaying,
    ensurePaymentIntent,
    setError,
    setPaymentError,
    setEligibilityStatus,
    setIntentId,
    setCheckoutQuote,
  });

  const pay = useWalletPayment({
    attempt: paymentAttempt,
    ensurePaymentIntent,
    checkBeforePaying,
    scanFlow,
    setError,
    setPaymentError,
    setEligibilityStatus,
    setLoading,
    setPaymentStage,
    setIntentId,
    setCheckoutQuote,
    completeConfirmedCheckout,
    showToast,
  });

  const reset = () => {
    scanFlow.cancelScan();
    paymentState.reset();
    setTxSignature(null);
    setEligibilityStatus(null);
    setIntentId(null);
    setCheckoutQuote(null);
    paymentAttempt.reset();
  };

  return {
    loading,
    paymentStage,
    error,
    eligibilityStatus,
    checkoutQuote,
    txSignature,
    completedOrder,
    orderRecordFailed,
    recordingOrder,
    pay,
    scan: scanFlow.scan,
    scanWaiting: scanFlow.scanWaiting,
    scanPay,
    cancelScan: scanFlow.cancelScan,
    resumeScan: scanFlow.resumeScan,
    hasPendingScan: scanFlow.hasPendingScan,
    newScan,
    cancelScanPayment,
    retrySaveOrder,
    reset,
    // Same Alert + toast as pay(), for errors outside it (e.g. no wallet yet).
    showError: setPaymentError,
  };
}
