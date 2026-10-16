import React from "react";
import {
  Box,
  Button,
  DialogActions,
  DialogContent,
  Typography,
} from "@mui/material";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import CloseIcon from "@mui/icons-material/Close";
import FeePaymentCheckoutShell from "../../../components/FeePaymentDialog/FeePaymentCheckoutShell";
import { monthLabel } from "../../../lib/adMonths";
import { formatUsdc } from "../../../lib/money";
import type { FeeProcessingStep } from "../../../hooks/payment/feePaymentTypes";

interface AdvertisingPaymentContentProps {
  success: boolean;
  submission: { id: string; month: string } | null;
  walletAddress: string | null;
  paymentMode: "wallet" | "scan";
  setPaymentMode: (value: "wallet" | "scan") => void;
  error: string | null;
  paymentError: string | null;
  scanError: string | null;
  busy: boolean;
  processing: FeeProcessingStep | null;
  close: () => void;
  pay: () => void;
  feeAmount: number;
}

function AdvertisingSuccessContent({
  submission,
  feeAmount,
  close,
}: Pick<AdvertisingPaymentContentProps, "submission" | "feeAmount" | "close">) {
  return (
    <>
      <div className="paymentDialogHeader paymentDialogHeader--minimal">
        <button
          type="button"
          className="paymentDialogClose"
          onClick={close}
          aria-label="Close"
        >
          <CloseIcon fontSize="small" />
        </button>
      </div>
      <DialogContent className="paymentDialogContent" sx={{ pt: 0 }}>
        <Box
          display="flex"
          flexDirection="column"
          alignItems="center"
          textAlign="center"
          py={1}
          gap={1.5}
        >
          <CheckCircleOutlineIcon
            sx={{ fontSize: 56, color: "success.main" }}
          />
          <Typography variant="h5" fontWeight={700}>
            Submitted for review
          </Typography>
          <Typography variant="body1" color="text.secondary">
            Your {formatUsdc(feeAmount)} USDC payment was confirmed. We will
            review your photos before{" "}
            {submission ? monthLabel(submission.month) : "the month"} begins.
          </Typography>
        </Box>
      </DialogContent>
      <DialogActions className="paymentDialogActions paymentSuccessActions">
        <Button className="paymentCancelBtn" onClick={close}>
          Done
        </Button>
      </DialogActions>
    </>
  );
}

export default function AdvertisingPaymentContent({
  success,
  submission,
  walletAddress,
  paymentMode,
  setPaymentMode,
  error,
  paymentError,
  scanError,
  busy,
  processing,
  close,
  pay,
  feeAmount,
}: AdvertisingPaymentContentProps) {
  if (success)
    return (
      <AdvertisingSuccessContent
        submission={submission}
        feeAmount={feeAmount}
        close={close}
      />
    );

  return (
    <FeePaymentCheckoutShell
      titleId="ad-payment-title"
      paymentModeName="advertising-payment-mode"
      statusLabel="Advertising"
      statusValue={submission ? monthLabel(submission.month) : ""}
      paymentMode={paymentMode}
      setPaymentMode={setPaymentMode}
      error={error || paymentError || scanError}
      busy={busy}
      processing={processing}
      onClose={close}
      pay={pay}
      paymentLabel={
        paymentMode === "scan"
          ? "Scan to pay"
          : `Pay ${formatUsdc(feeAmount)} USDC`
      }
      walletAddress={walletAddress}
      requireWalletForPay
    >
      <Box className="orderSummaryCard">
        <div className="summaryRow">
          <span>Monthly submission, up to 3 photos</span>
          <span>{formatUsdc(feeAmount)} USDC</span>
        </div>
        <div className="summaryRow summaryTotal">
          <span>Total to pay</span>
          <span>{formatUsdc(feeAmount)} USDC</span>
        </div>
        <div className="summaryNote">
          Your wallet's network fee is shown separately when you approve.
        </div>
      </Box>
      <Typography variant="body2" color="text.secondary">
        Selection is subject to review. Rejected submissions are non-refundable.
      </Typography>
    </FeePaymentCheckoutShell>
  );
}
