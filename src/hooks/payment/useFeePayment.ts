import { useState } from "react";
import { useSelector } from "react-redux";
import { selectWalletAddress } from "../../redux/walletSlice";
import { apiErrorMessage } from "../../lib/apiErrorMessage";
import {
  clearPaidPublicationFee,
  savePaidPublicationFee,
} from "../../lib/paidPublicationFee";
import useFeeScan from "../useFeeScan";
import useIntentPayment from "../useIntentPayment";
import useFeePaymentActions from "./useFeePaymentActions";
import useFeePaymentRecovery from "./useFeePaymentRecovery";
import useFeePaymentClose from "./useFeePaymentClose";
import useFeePaymentIntent from "./useFeePaymentIntent";
import type {
  FeePaymentMethod,
  FeePaymentOptions,
  FeePaymentStep,
  FeeProcessingStep,
  HeldFee,
} from "./feePaymentTypes";

const DEFAULT_MESSAGES = {
  paymentStart: "Could not start the payment. Please try again.",
  paidUpdateFailure:
    "Payment confirmed, but the update did not finish. Retry below; you will not be asked to pay again.",
  retryUpdateFailure:
    "Payment confirmed. The update still failed; contact support with this transaction signature.",
};

export default function useFeePayment({
  owner,
  open,
  initialStep = "PAY",
  initialMethod = "USDC",
  createIntent,
  onPaid,
  onClose,
  onPaymentConfirmed,
  onOwnerChange,
  messages = DEFAULT_MESSAGES,
}: FeePaymentOptions) {
  const walletAddress = useSelector(selectWalletAddress) ?? null;
  const paymentFlow = useIntentPayment({ owner });
  const [step, setStep] = useState<FeePaymentStep>(initialStep);
  const [paymentMode, setPaymentMode] = useState<"wallet" | "scan">("wallet");
  const [paymentMethod, setPaymentMethodState] =
    useState<FeePaymentMethod>(initialMethod);
  const [error, setError] = useState<string | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState<string | null>(null);
  const [processing, setProcessing] = useState<FeeProcessingStep | null>(null);
  const [paidFee, setPaidFee] = useState<HeldFee | null>(null);

  const holdPaidFee = (fee: HeldFee) => {
    if (fee.intentId && fee.txSignature)
      savePaidPublicationFee(
        { intentId: fee.intentId, txSignature: fee.txSignature },
        owner,
      );
    setPaidFee(fee);
    setError(null);
    setStep("SAVE_PENDING");
  };

  const finish = async (fee: HeldFee) => {
    await onPaid(fee);
    clearPaidPublicationFee(owner);
    setStep("SUCCESS");
  };

  const intentFlow = useFeePaymentIntent({
    owner,
    createIntent,
    setIdempotencyKey,
    setPaidFee,
    setError,
    setStep,
  });

  const scanFlow = useFeeScan({
    owner,
    open,
    checkBeforePaying: paymentFlow.checkBeforePaying,
    onPaid: (fee, payment, scan) => {
      holdPaidFee(fee);
      onPaymentConfirmed?.(fee, {
        paymentMethod: scan.paymentMethod,
        walletAddress: payment.walletAddress,
        scan,
      });
      setProcessing("verifying");
      void Promise.resolve()
        .then(() => onPaid(fee))
        .then(() => {
          clearPaidPublicationFee(owner);
          setStep("SUCCESS");
        })
        .catch((caught: unknown) =>
          setError(apiErrorMessage(caught, messages.paidUpdateFailure)),
        )
        .finally(() => setProcessing(null));
    },
  });

  const busy = paymentFlow.loading || scanFlow.loading || Boolean(processing);

  useFeePaymentRecovery({
    owner,
    open,
    initialStep,
    walletAddress,
    paymentFlow,
    paidFee,
    holdPaidFee,
    setPaidFee,
    setStep,
    setError,
    setIdempotencyKey,
    abandonedRef: intentFlow.abandonedRef,
    onOwnerChange,
  });

  const close = useFeePaymentClose({
    open,
    initialStep,
    initialMethod,
    step,
    processing,
    paymentFlow,
    scanFlow,
    setStep,
    setError,
    setIdempotencyKey,
    setPaymentMethod: setPaymentMethodState,
    setProcessing,
    setPaidFee,
    clearAbandonedIntent: intentFlow.clearAbandonedIntent,
    onClose,
  });

  const setPaymentMethod = (method: FeePaymentMethod) => {
    setPaymentMethodState(method);
    setIdempotencyKey(null);
  };

  const actions = useFeePaymentActions({
    owner,
    paymentMode,
    paymentMethod,
    setPaymentMethod,
    walletAddress,
    idempotencyKey,
    setIdempotencyKey,
    setProcessing,
    busy,
    scanFlow,
    paymentFlow,
    makeIntent: intentFlow.makeIntent,
    holdAlreadyPaid: intentFlow.holdAlreadyPaid,
    holdPaidFee,
    releaseIntent: intentFlow.releaseIntent,
    replaceIntent: intentFlow.replaceIntent,
    finish,
    setError,
    messages,
    onPaymentConfirmed,
  });

  return {
    step,
    setStep,
    paymentMode,
    setPaymentMode,
    paymentMethod,
    setPaymentMethod,
    error,
    setError,
    processing,
    busy,
    paidFee,
    walletAddress,
    scanFlow,
    paymentFlow,
    pay: actions.pay,
    retryUpdate: () => actions.retryUpdate(paidFee),
    close,
    newCode: actions.newCode,
  };
}
