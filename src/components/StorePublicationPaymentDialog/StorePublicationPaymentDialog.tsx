import React, { useState } from "react";
import { useSelector } from "react-redux";
import { config } from "../../config";
import { createStorePublicationFeeIntent } from "../../api/storeProfileApi";
import type { RootState } from "../../redux/store";
import { publicationFeeOwner } from "../../lib/paidPublicationFee";
import { useOptionalStoreSession } from "../../pages/StoreSetup/StoreSessionContext";
import { buildReceiptPdf } from "../../lib/orderPdf";
import { savePdf } from "../../lib/savePdf";
import useFeePayment from "../../hooks/payment/useFeePayment";
import type {
  FeePaymentDetails,
  HeldFee,
} from "../../hooks/payment/feePaymentTypes";
import FeePaymentDialog from "../FeePaymentDialog/FeePaymentDialog";
import StorePublicationPaymentContent, {
  type PublicationReceipt,
} from "./StorePublicationPaymentContent";
import "../Cart/Cart.scss";

// Per year. Must match wrhseapi's PUBLIC_STORE_APPLICATION_FEE_USDC.
export const PUBLICATION_FEE_USDC = 150;
const USDC_TO_HBX_RATE = Number(config.usdcToHbxRate);

function publicationReceipt(
  fee: HeldFee,
  details: FeePaymentDetails,
): PublicationReceipt | null {
  if (!fee.intentId) return null;
  const scanTotal = details.scan?.totalUsdc;
  return {
    orderId: fee.intentId,
    date: new Date(),
    paymentMethod: details.paymentMethod,
    txSignature: fee.txSignature,
    walletAddress: details.walletAddress,
    customer: { name: "WRHSE merchant", email: "" },
    items: [
      {
        quantity: 1,
        title: "Public store annual fee",
        unitPriceUsdc: PUBLICATION_FEE_USDC,
      },
    ],
    totals: {
      subtotal: PUBLICATION_FEE_USDC,
      vat: 0,
      fee: scanTotal ? scanTotal - PUBLICATION_FEE_USDC : 0,
      total: scanTotal ?? PUBLICATION_FEE_USDC,
    },
  };
}

interface StorePublicationPaymentDialogProps {
  open: boolean;
  onClose: () => void;
  onPaid: (fee: HeldFee) => Promise<unknown> | unknown;
  renewal?: boolean;
}

// `renewal` is an approved store paying for another year, with no new review.
const StorePublicationPaymentDialog = ({
  open,
  onClose,
  onPaid,
  renewal = false,
}: StorePublicationPaymentDialogProps) => {
  const userId = useSelector((state: RootState) => state.auth?.user?.id);
  const tenantSlug = useOptionalStoreSession()?.tenantSlug;
  const owner = publicationFeeOwner(userId, tenantSlug);
  const [receipt, setReceipt] = useState<PublicationReceipt | null>(null);
  const [downloadingReceipt, setDownloadingReceipt] = useState(false);

  const feePayment = useFeePayment({
    owner,
    open,
    initialStep: "PAY",
    createIntent: createStorePublicationFeeIntent,
    onClose,
    onPaid,
    onOwnerChange: () => setReceipt(null),
    messages: {
      paymentStart: "Could not start the payment. Please try again.",
      paidUpdateFailure:
        "Payment confirmed, but the store update did not finish. Retry below without paying again.",
      retryUpdateFailure:
        "The store update still failed; contact support with this transaction signature.",
    },
    onPaymentConfirmed: (fee: HeldFee, details: FeePaymentDetails) =>
      setReceipt(publicationReceipt(fee, details)),
  });

  const {
    step,
    paymentMode,
    setPaymentMode,
    paymentMethod,
    setPaymentMethod,
    error,
    setError,
    processing,
    busy,
    paidFee,
    scanFlow,
    paymentFlow,
    pay,
    retryUpdate,
    close,
    newCode,
  } = feePayment;

  const downloadReceipt = async () => {
    if (!receipt || downloadingReceipt) return;
    setDownloadingReceipt(true);
    try {
      const pdf = await buildReceiptPdf(receipt);
      await savePdf(pdf.doc, pdf.filename);
    } catch {
      setError("Could not create the receipt. Please try again.");
    } finally {
      setDownloadingReceipt(false);
    }
  };

  const contentProps = {
    feeAmount: PUBLICATION_FEE_USDC,
    usdcToHbxRate: USDC_TO_HBX_RATE,
    renewal,
    paymentMode,
    setPaymentMode,
    paymentMethod,
    setPaymentMethod,
    error,
    paymentError: paymentFlow.error,
    scanError: scanFlow.error,
    busy,
    processing,
    close,
    pay,
    receipt,
    downloadingReceipt,
    downloadReceipt,
  } as const;

  return (
    <FeePaymentDialog
      open={open}
      titleId="public-store-payment-title"
      step={step}
      scan={scanFlow.scan}
      scanWaiting={scanFlow.scanWaiting}
      scanLoading={scanFlow.loading}
      scanError={scanFlow.error}
      error={error}
      busy={busy}
      pendingMessage="Your payment is confirmed, but the store update did not finish. Retry the update below; you will not be asked to pay again."
      retryLabel="Retry store update"
      transaction={paidFee?.txSignature}
      scanConfirmationText="Keep this tab open. Your public store payment confirmation appears here."
      onClose={close}
      onRecheck={scanFlow.resumeScan}
      onNewCode={newCode}
      onRetry={retryUpdate}
      payContent={
        <StorePublicationPaymentContent {...contentProps} success={false} />
      }
      successContent={
        <StorePublicationPaymentContent {...contentProps} success />
      }
    />
  );
};

export default StorePublicationPaymentDialog;
