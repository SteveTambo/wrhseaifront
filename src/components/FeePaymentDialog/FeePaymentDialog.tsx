import type { ReactNode } from "react";
import {
  Alert,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  Typography,
} from "@mui/material";
import CheckCircleRoundedIcon from "@mui/icons-material/CheckCircleRounded";
import CartScanStep from "../Cart/CartScanStep";
import type { ScanPaymentIntent } from "../../lib/checkoutScan";
import { useTranslation } from "../../i18n";

interface FeeScanView extends ScanPaymentIntent {
  qrUrl: string;
  totalUsdc: number;
  payload: Record<string, never>;
}

interface FeePaymentDialogProps {
  open: boolean;
  titleId: string;
  step: "PAY" | "SAVE_PENDING" | "SUCCESS";
  scan: FeeScanView | null;
  scanWaiting: boolean;
  scanLoading: boolean;
  scanError: string | null;
  error: string | null;
  busy: boolean;
  pendingMessage: string;
  retryLabel: string;
  transaction?: string;
  scanConfirmationText: string;
  onClose: () => void;
  onRecheck: () => void;
  onNewCode: () => void;
  onCancelPayment?: () => void;
  onRetry: () => void;
  payContent: ReactNode;
  successContent: ReactNode;
}

export default function FeePaymentDialog({
  open,
  titleId,
  step,
  scan,
  scanWaiting,
  scanLoading,
  scanError,
  error,
  busy,
  pendingMessage,
  retryLabel,
  transaction,
  scanConfirmationText,
  onClose,
  onRecheck,
  onNewCode,
  onCancelPayment,
  onRetry,
  payContent,
  successContent,
}: FeePaymentDialogProps) {
  const { t } = useTranslation();
  return (
    <Dialog
      open={open}
      onClose={onClose}
      PaperProps={{ className: "paymentDialogPaper" }}
      aria-labelledby={titleId}
    >
      {step === "PAY" && scan ? (
        <CartScanStep
          titleId={titleId}
          scan={scan}
          waiting={scanWaiting}
          loading={scanLoading}
          error={scanError || error}
          onClose={onClose}
          onRecheck={onRecheck}
          onNewCode={onNewCode}
          onCancelPayment={onCancelPayment}
          confirmationText={scanConfirmationText}
        />
      ) : step === "PAY" ? (
        payContent
      ) : step === "SAVE_PENDING" ? (
        <>
          <div className="paymentDialogHeader paymentDialogHeader--minimal">
            <Typography
              variant="h6"
              className="paymentDialogTitle"
              id={titleId}
            >
              {t("checkout.feePayment.paymentConfirmed")}
            </Typography>
          </div>
          <DialogContent className="paymentDialogContent feePaymentPendingContent">
            <div className="feePaymentPending" role="status" aria-live="polite">
              <span className="feePaymentPendingMark" aria-hidden="true">
                <CheckCircleRoundedIcon />
              </span>
              <Typography className="feePaymentPendingCopy">
                {pendingMessage}
              </Typography>
              {transaction && (
                <Typography className="feePaymentPendingTransaction">
                  {t("checkout.feePayment.transaction", { transaction })}
                </Typography>
              )}
              {busy && (
                <CircularProgress
                  className="feePaymentPendingProgress"
                  size={22}
                  aria-label={t("checkout.feePayment.paymentConfirmed")}
                />
              )}
            </div>
            {error && <Alert severity="error">{error}</Alert>}
          </DialogContent>
          <DialogActions className="paymentDialogActions">
            <Button
              onClick={onRetry}
              disabled={busy}
              aria-label={
                busy
                  ? t("checkout.feePayment.retryInProgress", {
                      retryLabel,
                    })
                  : undefined
              }
            >
              {busy ? <CircularProgress size={16} /> : retryLabel}
            </Button>
            <Button
              className="paymentCancelBtn"
              onClick={onClose}
              disabled={busy}
            >
              {t("checkout.close")}
            </Button>
          </DialogActions>
        </>
      ) : (
        successContent
      )}
    </Dialog>
  );
}
