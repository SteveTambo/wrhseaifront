import { useRef, useState } from "react";
import useCheckoutScan from "./useCheckoutScan";
import {
  paymentScanStorage,
  preparePaymentScan,
  recoverScanPayment,
} from "../lib/paymentScan";
import { cancelFeeScan } from "../api/scanCancelApi";
import type { PendingPaymentScan } from "../lib/paymentScan";
import { savePaidPublicationFee } from "../lib/paidPublicationFee";
import { requestWalletBalanceRefresh } from "../lib/walletBalanceEvents";

export default function useFeeScan({
  owner,
  open,
  onPaid,
  checkBeforePaying,
}: {
  owner: string;
  open: boolean;
  checkBeforePaying?: () => Promise<boolean>;
  onPaid: (
    fee: { intentId: string; txSignature: string },
    payment: { walletAddress: string },
    scan: PendingPaymentScan<Record<string, never>>,
  ) => void;
}) {
  const submissionRef = useRef(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scanFlow = useCheckoutScan({
    scope: owner,
    enabled: open,
    storage: paymentScanStorage<Record<string, never>>(`fee:${owner}`),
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
  // `create` returns null when there is nothing to scan (the payment already landed).
  const pay = async (
    create: () => Promise<{ intentId: string } | null>,
    method: "USDC" | "HBX",
  ) => {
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
  // Retires the old QR at the payment service first, so a new code is
  // ready at once instead of after the old one expires.
  const newCode = async () => {
    scanFlow.cancelScan();
    setError(null);
    return scanFlow.releaseScan((pending) => cancelFeeScan(pending.intentId));
  };
  // Cancels the QR at once when the payment service agrees, so the merchant
  // can pay another way; the next payment gets a fresh intent.
  const cancelPayment = async () => {
    setError(null);
    return scanFlow.cancelPending((pending) => cancelFeeScan(pending.intentId));
  };
  return { ...scanFlow, loading, error, pay, newCode, cancelPayment };
}
