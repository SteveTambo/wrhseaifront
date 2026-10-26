import useCheckoutScan from "../useCheckoutScan";
import { cancelCheckoutScan } from "../../api/scanCancelApi";
import {
  paymentScanStorage,
  preparePaymentScan,
  recoverScanPayment,
} from "../../lib/paymentScan";
import type { DonationRecord } from "./useDonationOrderRecords";
import type { DonationIntentInput } from "./donationIntent";
import type { MutableRefObject } from "react";
import { requestWalletBalanceRefresh } from "../../lib/walletBalanceEvents";

type ScanDonationRecord = Omit<DonationRecord, "txSignature" | "walletAddress">;
type DonationScanInput = {
  store: { id: string | number; name: string };
  amount: number;
  customer: Record<string, string | undefined>;
  detectedCountry: string | undefined;
  open: boolean;
  submissionRef: { current: boolean };
  setLoading: (loading: boolean) => void;
  showError: (message: string) => void;
  setTxSignature: (signature: string | null) => void;
  checkBeforePaying: () => Promise<boolean>;
  validateForm: () => string | null | undefined;
  reset: () => void;
  ensurePaymentIntent: (
    walletAddress: string | undefined,
    input?: DonationIntentInput,
  ) => Promise<string | null>;
  checkoutTokenRef: MutableRefObject<string | null>;
  clearError: () => void;
  setPendingRecord: (record: DonationRecord) => void;
  finalizeConfirmedDonation: (record: DonationRecord) => Promise<void>;
};

export function useDonationScan({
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
  clearError,
  setPendingRecord,
  finalizeConfirmedDonation,
}: DonationScanInput) {
  const scanScope = `donation:${store.id}`;
  const scanFlow = useCheckoutScan({
    scope: scanScope,
    enabled: open,
    storage: paymentScanStorage<ScanDonationRecord>(scanScope),
    submissionRef,
    setLoading,
    showError,
    recoverPaid: recoverScanPayment,
    onPaid: (scan, payment) => {
      const payload = {
        ...scan.payload,
        txSignature: payment.signature,
        walletAddress: payment.walletAddress,
      };
      setTxSignature(payment.signature);
      setPendingRecord(payload);
      requestWalletBalanceRefresh();
      void finalizeConfirmedDonation(payload);
    },
  });

  const startDonationScan = (
    input: Pick<
      DonationScanInput,
      "amount" | "customer" | "detectedCountry"
    > = {
      amount,
      customer,
      detectedCountry,
    },
  ) =>
    scanFlow.startScan(async () => {
      const currentIntentId = await ensurePaymentIntent(undefined, input);
      if (!currentIntentId) return null;
      return preparePaymentScan(currentIntentId, "USDC", {
        intentId: currentIntentId,
        checkoutToken: checkoutTokenRef.current as string,
        externalOrderId: currentIntentId,
        type: "donation",
        storeId: store.id,
        amountUsdc: input.amount,
        paymentMethod: "USDC",
        customer: { ...input.customer, country: input.detectedCountry },
      });
    });

  const scanPay = async () => {
    if (submissionRef.current) return;
    clearError();
    if (scanFlow.hasPendingScan()) {
      scanFlow.resumeScan();
      return;
    }
    if (!(await checkBeforePaying())) return;
    const formError = validateForm();
    if (formError) {
      showError(formError);
      return;
    }
    await startDonationScan();
  };

  const newScan = async () => {
    const saved = scanFlow.scan?.payload;
    scanFlow.cancelScan();
    // Retired at the payment service first, so the new code is ready at once.
    if (
      !(await scanFlow.releaseScan((pending) =>
        cancelCheckoutScan(
          (pending as unknown as { payload: { checkoutToken: string } }).payload
            .checkoutToken,
        ),
      ))
    )
      return;
    reset();
    if (!saved) {
      await scanPay();
      return;
    }
    if (!(await checkBeforePaying())) return;
    const details = { ...saved.customer };
    const country = details.country;
    delete details.country;
    await startDonationScan({
      amount: Number(saved.amountUsdc),
      customer: details,
      detectedCountry: country,
    });
  };

  // Cancels the QR at once when the payment service agrees; the dialog then
  // returns to the details step.
  const cancelScanPayment = async () => {
    const cancelled = await scanFlow.cancelPending((pending) =>
      cancelCheckoutScan(
        (pending as unknown as { payload: { checkoutToken: string } }).payload
          .checkoutToken,
      ),
    );
    if (cancelled) reset();
    return cancelled;
  };

  return { scanFlow, scanPay, newScan, cancelScanPayment };
}
