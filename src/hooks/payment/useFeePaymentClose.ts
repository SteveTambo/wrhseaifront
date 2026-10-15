import useBackButton from "../useBackButton";
import type {
  FeePaymentStep,
  FeePaymentMethod,
  FeeProcessingStep,
  HeldFee,
} from "./feePaymentTypes";
import type useFeeScan from "../useFeeScan";
import type useIntentPayment from "../useIntentPayment";

interface FeePaymentCloseOptions {
  open: boolean;
  initialStep: FeePaymentStep;
  initialMethod: FeePaymentMethod;
  step: FeePaymentStep;
  processing: FeeProcessingStep | null;
  paymentFlow: ReturnType<typeof useIntentPayment>;
  scanFlow: ReturnType<typeof useFeeScan>;
  setStep: (step: FeePaymentStep) => void;
  setError: (error: string | null) => void;
  setIdempotencyKey: (key: string | null) => void;
  setPaymentMethod: (method: FeePaymentMethod) => void;
  setProcessing: (step: FeeProcessingStep | null) => void;
  setPaidFee: (fee: HeldFee | null) => void;
  clearAbandonedIntent: () => void;
  onClose: (submitted: boolean) => void;
}

export default function useFeePaymentClose({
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
  setPaymentMethod,
  setProcessing,
  setPaidFee,
  clearAbandonedIntent,
  onClose,
}: FeePaymentCloseOptions) {
  const close = () => {
    if (
      processing ||
      paymentFlow.loading ||
      (scanFlow.loading && !scanFlow.scan)
    )
      return;
    scanFlow.cancelScan();
    if (step !== "SAVE_PENDING") {
      setStep(initialStep);
      setError(null);
      setIdempotencyKey(null);
      setPaymentMethod(initialMethod);
      setProcessing(null);
      setPaidFee(null);
      clearAbandonedIntent();
    }
    onClose(step === "SUCCESS");
  };
  useBackButton(open, close);
  return close;
}
