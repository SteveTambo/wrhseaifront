import { useRef, useState } from "react";
import i18n from "../i18n";
import type { PaymentIntentResponse } from "../createPaymentIntent";
import { useDispatch } from "react-redux";
import { resetCart } from "../redux/cartReducer";
import { createPaymentAttempt } from "../lib/checkout/paymentAttempt";
import { showToast } from "../lib/toastStore";
import usePendingPaymentRecovery from "./usePendingPaymentRecovery";
import { clearCinemaCheckoutAttempt } from "../lib/cinemaCheckoutAttempt";
import { clearPendingPayment } from "../lib/pendingPayment";
import { useOrderRecording } from "./payment/useOrderRecording";
import { usePaymentIntent } from "./payment/usePaymentIntent";
import { useScanPayment } from "./payment/useScanPayment";
import { useCheckoutScanFlow } from "./payment/useCheckoutScanFlow";
import { useWalletPayment } from "./payment/useWalletPayment";
import {
  usePaymentFlowState,
  type EligibilityStatus,
} from "./payment/usePaymentFlowState";
import type { CompletedOrder } from "./payment/types";
import type { PendingPayment } from "../lib/paymentTypes";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isRecoveredOrder(
  value: unknown,
): value is Omit<CompletedOrder, "date"> & { date: string } {
  if (!isRecord(value)) return false;
  const order = value;
  const date = new Date(String(order.date));
  const validItems =
    Array.isArray(order.items) &&
    order.items.every(
      (item: unknown) =>
        isRecord(item) &&
        typeof item.title === "string" &&
        (typeof item.productId === "string" ||
          typeof item.productId === "number") &&
        typeof item.quantity === "number" &&
        Number.isFinite(item.quantity) &&
        typeof item.unitPriceUsdc === "number" &&
        Number.isFinite(item.unitPriceUsdc),
    );
  const totals = isRecord(order.totals) ? order.totals : null;
  return (
    typeof order.intentId === "string" &&
    typeof order.checkoutToken === "string" &&
    typeof order.orderId === "string" &&
    !Number.isNaN(date.getTime()) &&
    (order.paymentMethod === "USDC" || order.paymentMethod === "HBX") &&
    typeof order.txSignature === "string" &&
    typeof order.walletAddress === "string" &&
    typeof order.customer === "object" &&
    order.customer !== null &&
    validItems &&
    totals !== null &&
    ["subtotal", "vat", "fee", "total"].every(
      (key) => typeof totals[key] === "number" && Number.isFinite(totals[key]),
    )
  );
}

function handleCompletedCheckoutPayment(
  payment: PendingPayment | null,
  {
    showError,
    clearCart,
    setIntentId,
    setCheckoutQuote,
    setTxSignature,
    paymentAttempt,
    finalizeConfirmedOrder,
  }: {
    showError: (message: string) => void;
    clearCart: () => void;
    setIntentId: (intentId: string | null) => void;
    setCheckoutQuote: (
      quote: PaymentIntentResponse["breakdown"] | null,
    ) => void;
    setTxSignature: (signature: string | null) => void;
    paymentAttempt: ReturnType<typeof createPaymentAttempt>;
    finalizeConfirmedOrder: ReturnType<
      typeof useOrderRecording
    >["finalizeConfirmedOrder"];
  },
): void {
  const savedOrder = payment?.checkoutOrder;
  if (
    !payment ||
    !isRecoveredOrder(savedOrder) ||
    savedOrder.intentId !== payment.intentId ||
    savedOrder.txSignature !== payment.signature ||
    savedOrder.walletAddress !== payment.walletAddress ||
    savedOrder.paymentMethod !== payment.paymentMethod ||
    savedOrder.checkoutToken !== payment.checkoutToken
  ) {
    clearCinemaCheckoutAttempt();
    clearCart();
    setTxSignature(null);
    setIntentId(null);
    setCheckoutQuote(null);
    paymentAttempt.reset();
    clearPendingPayment("checkout");
    showError(i18n.t("ui.usePaymentFlow.completedPaymentOrderUnavailable"));
    return;
  }
  const order: CompletedOrder = {
    ...savedOrder,
    date: new Date(savedOrder.date),
  };
  clearCinemaCheckoutAttempt();
  clearCart();
  setTxSignature(savedOrder.txSignature);
  setIntentId(null);
  setCheckoutQuote(null);
  paymentAttempt.reset();
  void finalizeConfirmedOrder(
    order,
    {
      intentId: order.intentId,
      signature: order.txSignature,
      walletAddress: order.walletAddress,
      paymentMethod: order.paymentMethod,
    },
    true,
  );
}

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
  const { submissionRef } = paymentAttempt;

  const setPaymentError = (message: string) => {
    setError(message);
    showToast(message, "error");
  };

  const { retrySaveOrder, completeConfirmedCheckout, finalizeConfirmedOrder } =
    useOrderRecording({
      completedOrder,
      setCompletedOrder,
      setRecordingOrder,
      setOrderRecordFailed,
      setTxSignature,
      setCheckoutQuote,
      resetCart: () => dispatch(resetCart()),
    });

  const checkBeforePaying = usePendingPaymentRecovery({
    flow: "checkout",
    submissionRef,
    completedMessage: i18n.t("ui.usePaymentFlow.previousPaymentCompleted"),
    // The cart outlives a reload but the intent doesn't, so without this the
    // same cart could be paid a second time under a fresh idempotency key.
    onCompleted: (payment: PendingPayment | null) =>
      handleCompletedCheckoutPayment(payment, {
        showError: setPaymentError,
        clearCart: () => dispatch(resetCart()),
        setIntentId,
        setCheckoutQuote,
        setTxSignature,
        paymentAttempt,
        finalizeConfirmedOrder,
      }),
    onDiscard: () => {
      setIntentId(null);
      setCheckoutQuote(null);
      paymentAttempt.reset();
    },
    setError,
    showError: setPaymentError,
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
