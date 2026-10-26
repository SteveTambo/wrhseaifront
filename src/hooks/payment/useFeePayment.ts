import { useState } from "react";
import i18n from "../../i18n";
import { useSelector } from "react-redux";
import { selectWalletAddress } from "../../redux/walletSlice";
import { apiErrorMessage } from "../../lib/apiErrorMessage";
import {
  clearPaidPublicationFee,
  savePaidPublicationFee,
} from "../../lib/paidPublicationFee";
import useFeeScan from "../useFeeScan";
import useIntentPayment from "./useIntentPayment";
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

const defaultMessages = () => ({
  paymentStart: i18n.t("fees.defaults.paymentStart"),
  paidUpdateFailure: i18n.t("fees.defaults.paidUpdateFailure"),
  retryUpdateFailure: i18n.t("fees.defaults.retryUpdateFailure"),
});

// A fee paid by QR, applied like a wallet payment: the progress view stays up
// until the fee is applied, then success. The retry step shows only if
// applying fails, never as a flash in between.
function applyScannedFee(
  fee: HeldFee,
  {
    owner,
    onPaid,
    failureMessage,
    setStep,
    setError,
    setProcessing,
  }: {
    owner: string;
    onPaid: (fee: HeldFee) => Promise<unknown> | unknown;
    failureMessage: string;
    setStep: (step: FeePaymentStep) => void;
    setError: (error: string | null) => void;
    setProcessing: (step: FeeProcessingStep | null) => void;
  },
) {
  setProcessing("verifying");
  void Promise.resolve()
    .then(() => onPaid(fee))
    .then(() => {
      clearPaidPublicationFee(owner);
      setStep("SUCCESS");
    })
    .catch((caught: unknown) => {
      setStep("SAVE_PENDING");
      setError(apiErrorMessage(caught, failureMessage));
    })
    .finally(() => setProcessing(null));
}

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
  messages = defaultMessages(),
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

  // Saved first, so a landed payment survives a failed update or closed tab.
  const rememberPaidFee = (fee: HeldFee) => {
    if (fee.intentId && fee.txSignature)
      savePaidPublicationFee(
        { intentId: fee.intentId, txSignature: fee.txSignature },
        owner,
      );
    setPaidFee(fee);
    setError(null);
  };

  // The "payment received" step with a retry, for an unapplied paid fee.
  const holdPaidFee = (fee: HeldFee) => {
    rememberPaidFee(fee);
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
      rememberPaidFee(fee);
      onPaymentConfirmed?.(fee, {
        paymentMethod: scan.paymentMethod,
        walletAddress: payment.walletAddress,
        scan,
      });
      applyScannedFee(fee, {
        owner,
        onPaid,
        failureMessage: messages.paidUpdateFailure,
        setStep,
        setError,
        setProcessing,
      });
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
    cancelScanPayment: actions.cancelScanPayment,
  };
}
