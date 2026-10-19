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
import { useTranslation } from "../../../i18n";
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
  const { t } = useTranslation();
  return (
    <>
      <div className="paymentDialogHeader paymentDialogHeader--minimal">
        <button
          type="button"
          className="paymentDialogClose"
          onClick={close}
          aria-label={t("fees.close")}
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
            {t("fees.advertising.submittedTitle")}
          </Typography>
          <Typography variant="body1" color="text.secondary">
            {t("fees.advertising.submittedBody", {
              amount: formatUsdc(feeAmount),
              month: submission
                ? monthLabel(submission.month)
                : t("fees.advertising.theMonth"),
            })}
          </Typography>
        </Box>
      </DialogContent>
      <DialogActions className="paymentDialogActions paymentSuccessActions">
        <Button className="paymentCancelBtn" onClick={close}>
          {t("fees.done")}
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
  const { t } = useTranslation();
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
      statusLabel={t("fees.advertising.label")}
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
          ? t("fees.scanToPay")
          : t("fees.payAmountUsdc", { amount: formatUsdc(feeAmount) })
      }
      walletAddress={walletAddress}
      requireWalletForPay
    >
      <Box className="orderSummaryCard">
        <div className="summaryRow">
          <span>{t("fees.advertising.summary")}</span>
          <span>{t("fees.amountUsdc", { amount: formatUsdc(feeAmount) })}</span>
        </div>
        <div className="summaryRow summaryTotal">
          <span>{t("fees.totalToPay")}</span>
          <span>{t("fees.amountUsdc", { amount: formatUsdc(feeAmount) })}</span>
        </div>
        <div className="summaryNote">
          {t("fees.advertising.networkFeeNote")}
        </div>
      </Box>
      <Typography variant="body2" color="text.secondary">
        {t("fees.advertising.reviewNote")}
      </Typography>
    </FeePaymentCheckoutShell>
  );
}
