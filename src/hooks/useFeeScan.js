import { useRef, useState } from "react";
import useCheckoutScan from "./useCheckoutScan";
import {
  paymentScanStorage,
  preparePaymentScan,
  recoverScanPayment,
} from "../lib/paymentScan";
import { cancelFeeScan } from "../api/scanCancelApi";
import { savePaidPublicationFee } from "../lib/paidPublicationFee";
import { requestWalletBalanceRefresh } from "../lib/walletBalanceEvents";

/**
 * @param {{ owner: string, open: boolean, checkBeforePaying?: () => Promise<boolean>, onPaid: (fee: { intentId: string, txSignature: string }, payment: { walletAddress: string }, scan: import("../lib/paymentScan").PendingPaymentScan<Record<string, never>>) => void }} options
 */
export default function useFeeScan({ owner, open, onPaid, checkBeforePaying }) {
  const submissionRef = useRef(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(/** @type {string|null} */ (null));
  const scanFlow = useCheckoutScan({
    scope: owner,
    enabled: open,
    storage: paymentScanStorage(`fee:${owner}`),
    submissionRef,
    setLoading,
    showError: setError,
    recoverPaid: recoverScanPayment,
    onPaid: (scan, payment) => {
      const fee = { intentId: scan.intentId, txSignature: payment.signature };
      savePaidPublicationFee(fee, owner);
      requestWalletBalanceRefresh();
      onPaid(fee, payment, scan);
    },
  });
  /** @param {() => Promise<{ intentId: string }|null>} create null: nothing to scan (the payment already landed) @param {"USDC"|"HBX"} method */
  const pay = async (create, method) => {
    setError(null);
    if (
      !scanFlow.hasPendingScan() &&
      checkBeforePaying &&
      !(await checkBeforePaying())
    )
      return;
    await scanFlow.startScan(async () => {
      const intent = await create();
      if (!intent) return null;
      return preparePaymentScan(intent.intentId, method, {});
    });
  };
  const newCode = async () => {
    scanFlow.cancelScan();
    setError(null);
    return scanFlow.releaseScan();
  };
  // Cancels the QR at once when the payment service agrees, so the merchant
  // can pay another way; the next payment gets a fresh intent.
  const cancelPayment = async () => {
    setError(null);
    return scanFlow.cancelPending((pending) => cancelFeeScan(pending.intentId));
  };
  return { ...scanFlow, loading, error, pay, newCode, cancelPayment };
}
