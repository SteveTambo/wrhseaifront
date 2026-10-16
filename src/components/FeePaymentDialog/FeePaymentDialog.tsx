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
import CartScanStep from "../Cart/CartScanStep";
import type { ScanPaymentIntent } from "../../lib/checkoutScan";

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
  onRetry,
  payContent,
  successContent,
}: FeePaymentDialogProps) {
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
          confirmationText={scanConfirmationText}
        />
      ) : step === "PAY" ? (
        payContent
      ) : step === "SAVE_PENDING" ? (
        <>
          <div className="paymentDialogHeader paymentDialogHeader--minimal">
            <Typography variant="h6" className="paymentDialogTitle">
              Payment confirmed
            </Typography>
          </div>
          <DialogContent className="paymentDialogContent">
            <Alert severity="warning" sx={{ mb: 2 }}>
              {pendingMessage}
              {transaction && <> Transaction: {transaction}</>}
            </Alert>
            {error && <Alert severity="error">{error}</Alert>}
          </DialogContent>
          <DialogActions className="paymentDialogActions">
            <Button
              onClick={onRetry}
              disabled={busy}
              aria-label={busy ? `${retryLabel} in progress` : undefined}
            >
              {busy ? <CircularProgress size={16} /> : retryLabel}
            </Button>
            <Button
              className="paymentCancelBtn"
              onClick={onClose}
              disabled={busy}
            >
              Close
            </Button>
          </DialogActions>
        </>
      ) : (
        successContent
      )}
    </Dialog>
  );
}
