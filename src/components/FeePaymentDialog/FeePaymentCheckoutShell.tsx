import type { ReactNode } from "react";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  DialogActions,
  DialogContent,
  Typography,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import PaymentModeChoice from "../Cart/PaymentModeChoice";
import type { FeeProcessingStep } from "../../hooks/payment/feePaymentTypes";

interface FeePaymentCheckoutShellProps {
  titleId: string;
  paymentModeName: string;
  statusLabel: string;
  statusValue: ReactNode;
  paymentMode: "wallet" | "scan";
  setPaymentMode: (value: "wallet" | "scan") => void;
  error: string | null;
  busy: boolean;
  processing: FeeProcessingStep | null;
  onClose: () => void;
  pay: () => void;
  paymentLabel: string;
  walletAddress?: string | null;
  requireWalletForPay?: boolean;
  children: ReactNode;
}

function FeePaymentProgress({
  processing,
}: {
  processing: FeeProcessingStep | null;
}) {
  return (
    <Box className="paymentProcessing" role="status" aria-live="polite">
      <CircularProgress size={28} thickness={4} />
      <Box>
        <Typography className="paymentProcessingTitle">
          {processing === "wallet"
            ? "Approve in your wallet"
            : processing === "verifying"
              ? "Verifying payment"
              : "Preparing payment"}
        </Typography>
        <Typography className="paymentProcessingText">
          {processing === "wallet"
            ? "Confirm the transaction to continue."
            : "Please keep this window open."}
        </Typography>
      </Box>
    </Box>
  );
}

export default function FeePaymentCheckoutShell({
  titleId,
  paymentModeName,
  statusLabel,
  statusValue,
  paymentMode,
  setPaymentMode,
  error,
  busy,
  processing,
  onClose,
  pay,
  paymentLabel,
  walletAddress,
  requireWalletForPay = false,
  children,
}: FeePaymentCheckoutShellProps) {
  const walletMissing = requireWalletForPay && !walletAddress;

  return (
    <>
      <div className="paymentDialogHeader">
        <Typography variant="h6" className="paymentDialogTitle" id={titleId}>
          WRHSE Payment Checkout
        </Typography>
        <button
          type="button"
          className="paymentDialogClose"
          onClick={onClose}
          aria-label="Close"
        >
          <CloseIcon fontSize="small" />
        </button>
      </div>
      <DialogContent className="paymentDialogContent" sx={{ pt: 0 }}>
        <Box className="walletStatusRow">
          <span className="walletStatusLabel">{statusLabel}</span>
          <span className="walletStatusValue">{statusValue}</span>
        </Box>
        <PaymentModeChoice
          name={paymentModeName}
          value={paymentMode}
          onChange={setPaymentMode}
          disabled={busy}
        />
        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}
        {walletMissing && paymentMode === "wallet" && (
          <Alert severity="info" sx={{ mb: 2 }}>
            Connect your Solana wallet first, then pay.
          </Alert>
        )}
        {busy && <FeePaymentProgress processing={processing} />}
        {children}
      </DialogContent>
      <DialogActions className="paymentDialogActions">
        <Button className="paymentCancelBtn" onClick={onClose} disabled={busy}>
          Cancel
        </Button>
        <Button
          className="paymentDoneBtn"
          onClick={pay}
          disabled={busy || (paymentMode === "wallet" && walletMissing)}
        >
          {busy ? <CircularProgress size={16} color="inherit" /> : paymentLabel}
        </Button>
      </DialogActions>
    </>
  );
}
