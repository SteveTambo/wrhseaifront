import { useEffect, useRef } from "react";
import type { MutableRefObject } from "react";
import { readPaidPublicationFee } from "../../lib/paidPublicationFee";
import useIntentPayment from "./useIntentPayment";
import type { FeePaymentStep, HeldFee } from "./feePaymentTypes";

interface FeePaymentRecoveryOptions {
  owner: string;
  open: boolean;
  initialStep: FeePaymentStep;
  walletAddress: string | null;
  paymentFlow: ReturnType<typeof useIntentPayment>;
  paidFee: HeldFee | null;
  holdPaidFee: (fee: HeldFee) => void;
  setPaidFee: (fee: HeldFee | null) => void;
  setStep: (step: FeePaymentStep) => void;
  setError: (error: string | null) => void;
  setIdempotencyKey: (key: string | null) => void;
  abandonedRef: MutableRefObject<string | null>;
  onOwnerChange?: () => void;
}

export default function useFeePaymentRecovery({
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
  abandonedRef,
  onOwnerChange,
}: FeePaymentRecoveryOptions) {
  const ownerRef = useRef(owner);

  useEffect(() => {
    const switched = ownerRef.current !== owner;
    ownerRef.current = owner;
    if (switched) {
      setStep(initialStep);
      setError(null);
      setIdempotencyKey(null);
      setPaidFee(null);
      abandonedRef.current = null;
      onOwnerChange?.();
    }
    if (!open || (paidFee && !switched)) return;
    const stored = readPaidPublicationFee(owner);
    if (stored) holdPaidFee(stored);
    // The owner and open state govern which held payment may be restored.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, owner]);

  // The payment service refused to build for this intent and it is unpaid, so
  // the next Pay must ask for it to be replaced. Resetting the key alone is
  // not enough: the API hands back the same reserved intent, and every Pay
  // hits the same refusal. The payment service still decides (it retires the
  // intent only when no signed payment can land on it).
  useEffect(() => {
    if (!paymentFlow.staleIntent) return;
    abandonedRef.current = paymentFlow.staleIntent;
    setIdempotencyKey(null);
  }, [paymentFlow.staleIntent, setIdempotencyKey, abandonedRef]);

  useEffect(() => {
    if (paymentFlow.recovered) holdPaidFee(paymentFlow.recovered);
    // Recovered values are emitted once for the payment which this owner made.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paymentFlow.recovered]);

  useEffect(() => {
    setIdempotencyKey(null);
  }, [walletAddress, setIdempotencyKey]);
}
