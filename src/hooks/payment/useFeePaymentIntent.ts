import { useRef } from "react";
import { readPendingPayment } from "../../lib/pendingPayment";
import type {
  FeeIntent,
  FeePaymentOptions,
  FeePaymentStep,
  HeldFee,
} from "./feePaymentTypes";

interface FeePaymentIntentOptions {
  owner: string;
  createIntent: FeePaymentOptions["createIntent"];
  setIdempotencyKey: (key: string | null) => void;
  setPaidFee: (fee: HeldFee | null) => void;
  setError: (error: string | null) => void;
  setStep: (step: FeePaymentStep) => void;
}

export default function useFeePaymentIntent({
  owner,
  createIntent,
  setIdempotencyKey,
  setPaidFee,
  setError,
  setStep,
}: FeePaymentIntentOptions) {
  const abandonedRef = useRef<string | null>(null);

  const releaseIntent = (intentId: string | null) => {
    if (!intentId || readPendingPayment("intent", owner)) return;
    abandonedRef.current = intentId;
    setIdempotencyKey(null);
  };

  const makeIntent = async (key: string): Promise<FeeIntent> => {
    const intent = await createIntent(key, abandonedRef.current);
    abandonedRef.current = null;
    return intent;
  };

  const holdAlreadyPaid = (intentId: string) => {
    setPaidFee({ intentId });
    setError(null);
    setStep("SAVE_PENDING");
  };

  return {
    releaseIntent,
    makeIntent,
    holdAlreadyPaid,
    replaceIntent: (intentId: string) => {
      abandonedRef.current = intentId;
    },
    clearAbandonedIntent: () => {
      abandonedRef.current = null;
    },
    abandonedRef,
  };
}
