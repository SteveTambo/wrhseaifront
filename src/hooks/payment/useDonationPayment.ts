import { useRef, useState } from "react";
import i18n from "../../i18n";
import { showToast } from "../../lib/toastStore";
import usePendingPaymentRecovery from "../usePendingPaymentRecovery";
import type { BuiltPaymentTransaction } from "../../lib/paymentTypes";
import { useDonationOrderRecords } from "./useDonationOrderRecords";
import { createDonationWalletPayment } from "./donationWalletPayment";
import {
  ensureDonationPaymentIntent,
  type DonationIntentInput,
} from "./donationIntent";
import { useDonationScan } from "./useDonationScan";

type DonationInput = {
  store: { id: string | number; name: string };
  amount: number;
  customer: Record<string, string | undefined>;
  detectedCountry: string | undefined;
  validateForm: () => string | null | undefined;
  open?: boolean;
};

/**
 * Handles donation intents, signing, verification, and record-only retries.
 */
export default function useDonationPayment({
  store,
  amount,
  customer,
  detectedCountry,
  validateForm,
  open = true,
}: DonationInput) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [intentId, setIntentId] = useState<string | null>(null);
  const [txSignature, setTxSignature] = useState<string | null>(null);
  const idempotencyKeyRef = useRef<string | null>(null);
  const checkoutTokenRef = useRef<string | null>(null);
  const intentFingerprintRef = useRef<string | null>(null);
  const builtTransactionRef = useRef<BuiltPaymentTransaction | null>(null);
  const submissionRef = useRef(false);

  const showError = (message: string) => {
    setError(message);
    showToast(message, "error");
  };
  const records = useDonationOrderRecords({
    setLoading,
    setError,
    setTxSignature,
    showError,
  });

  const checkBeforePaying = usePendingPaymentRecovery({
    flow: "donation",
    submissionRef,
    completedMessage: i18n.t("donate.errors.previousPaymentCompleted"),
    onDiscard: () => {
      setIntentId(null);
      idempotencyKeyRef.current = null;
      checkoutTokenRef.current = null;
      intentFingerprintRef.current = null;
      builtTransactionRef.current = null;
    },
    setError,
    showError,
  });

  const ensurePaymentIntent = (
    walletAddress: string | undefined,
    input: DonationIntentInput = { amount, customer, detectedCountry },
  ) =>
    ensureDonationPaymentIntent(
      {
        store,
        amount,
        customer,
        detectedCountry,
        intentId,
        setIntentId,
        idempotencyKeyRef,
        checkoutTokenRef,
        intentFingerprintRef,
        builtTransactionRef,
        showError,
      },
      walletAddress,
      input,
    );

  const reset = () => {
    scanFlow.cancelScan();
    setError(null);
    setIntentId(null);
    setTxSignature(null);
    records.reset();
    idempotencyKeyRef.current = null;
    checkoutTokenRef.current = null;
    intentFingerprintRef.current = null;
    builtTransactionRef.current = null;
  };

  const { scanFlow, scanPay, newScan, cancelScanPayment } = useDonationScan({
    store,
    amount,
    customer,
    detectedCountry,
    open,
    submissionRef,
    setLoading,
    showError,
    setTxSignature,
    checkBeforePaying,
    validateForm,
    reset,
    ensurePaymentIntent,
    checkoutTokenRef,
    clearError: () => setError(null),
    setPendingRecord: records.setPendingRecord,
    finalizeConfirmedDonation: records.finalizeConfirmedDonation,
  });

  const pay = createDonationWalletPayment({
    store,
    amount,
    customer,
    detectedCountry,
    validateForm,
    submissionRef,
    checkBeforePaying,
    showError,
    setError,
    setLoading,
    setTxSignature,
    intent: {
      ensure: ensurePaymentIntent,
      setIntentId,
      idempotencyKeyRef,
      checkoutTokenRef,
      intentFingerprintRef,
      builtTransactionRef,
    },
    scanFlow,
    records,
  });

  return {
    loading,
    error,
    txSignature,
    paidAmount: records.paidAmount,
    pendingRecord: records.pendingRecord,
    finalizing: records.finalizing,
    pay,
    recordDonation: records.recordDonation,
    reset,
    scan: scanFlow.scan,
    scanWaiting: scanFlow.scanWaiting,
    scanPay,
    newScan,
    cancelScanPayment,
    cancelScan: scanFlow.cancelScan,
    resumeScan: scanFlow.resumeScan,
  };
}
