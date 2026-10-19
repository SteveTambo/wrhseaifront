import React from "react";
import { useSelector } from "react-redux";
import { createAdvertisingFeeIntent } from "../../../api/advertisingApi";
import { useTranslation } from "../../../i18n";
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
  const { t } = useTranslation();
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
      paymentStart: t("fees.defaults.paymentStart"),
      paidUpdateFailure: t("fees.advertising.paidUpdateFailure"),
      retryUpdateFailure: t("fees.advertising.retryUpdateFailure"),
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
      pendingMessage={t("fees.advertising.pending")}
      retryLabel={t("fees.advertising.retry")}
      transaction={feePayment.paidFee?.txSignature}
      scanConfirmationText={t("fees.advertising.keepOpen")}
      onClose={feePayment.close}
      onRecheck={feePayment.scanFlow.resumeScan}
      onNewCode={feePayment.newCode}
      onCancelPayment={feePayment.cancelScanPayment}
      onRetry={feePayment.retryUpdate}
      payContent={
        <AdvertisingPaymentContent {...contentProps} success={false} />
      }
      successContent={<AdvertisingPaymentContent {...contentProps} success />}
    />
  );
}
