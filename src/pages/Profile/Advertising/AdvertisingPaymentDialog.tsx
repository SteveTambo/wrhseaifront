import React from "react";
import { useSelector } from "react-redux";
import { createAdvertisingFeeIntent } from "../../../api/advertisingApi";
import type { RootState } from "../../../redux/store";
import useFeePayment from "../../../hooks/payment/useFeePayment";
import type { HeldFee } from "../../../hooks/payment/feePaymentTypes";
import FeePaymentDialog from "../../../components/FeePaymentDialog/FeePaymentDialog";
import AdvertisingPaymentContent from "./AdvertisingPaymentContent";
import "../../../components/Cart/Cart.scss";

// Per month. Must match wrhseapi's ADVERTISING_FEE_USDC.
export const ADVERTISING_FEE_USDC = 5;

interface AdvertisingPaymentDialogProps {
  open: boolean;
  submission: { id: string; month: string } | null;
  /** `submitted` is true once the paid submission went through. */
  onClose: (submitted: boolean) => void;
  onPaid: (fee: HeldFee) => Promise<unknown> | unknown;
}

export default function AdvertisingPaymentDialog({
  open,
  submission,
  onClose,
  onPaid,
}: AdvertisingPaymentDialogProps) {
  const userId = useSelector((state: RootState) => state.auth?.user?.id);
  const owner = `advertising:${userId ?? ""}:${submission?.id ?? ""}`;
  const feePayment = useFeePayment({
    owner,
    open,
    initialStep: "PAY",
    createIntent: (key, replaceIntentId) =>
      createAdvertisingFeeIntent(submission!.id, key, replaceIntentId),
    onPaid,
    onClose,
    messages: {
      paymentStart: "Could not start the payment. Please try again.",
      paidUpdateFailure:
        "Payment confirmed, but the submission did not finish. Retry below; you will not be asked to pay again.",
      retryUpdateFailure:
        "Payment confirmed. The submission still did not finish; contact support with this transaction signature.",
    },
  });

  const contentProps = {
    submission,
    walletAddress: feePayment.walletAddress,
    paymentMode: feePayment.paymentMode,
    setPaymentMode: feePayment.setPaymentMode,
    error: feePayment.error,
    paymentError: feePayment.paymentFlow.error,
    scanError: feePayment.scanFlow.error,
    busy: feePayment.busy,
    processing: feePayment.processing,
    close: feePayment.close,
    pay: feePayment.pay,
    feeAmount: ADVERTISING_FEE_USDC,
  } as const;

  return (
    <FeePaymentDialog
      open={open}
      titleId="ad-payment-title"
      step={feePayment.step}
      scan={feePayment.scanFlow.scan}
      scanWaiting={feePayment.scanFlow.scanWaiting}
      scanLoading={feePayment.scanFlow.loading}
      scanError={feePayment.scanFlow.error}
      error={feePayment.error}
      busy={feePayment.busy}
      pendingMessage="Your payment is confirmed, but the submission did not finish. Retry below; you will not be asked to pay again."
      retryLabel="Finish submission"
      transaction={feePayment.paidFee?.txSignature}
      scanConfirmationText="Keep this tab open. Your submission confirmation appears here."
      onClose={feePayment.close}
      onRecheck={feePayment.scanFlow.resumeScan}
      onNewCode={feePayment.newCode}
      onRetry={feePayment.retryUpdate}
      payContent={
        <AdvertisingPaymentContent {...contentProps} success={false} />
      }
      successContent={<AdvertisingPaymentContent {...contentProps} success />}
    />
  );
}
