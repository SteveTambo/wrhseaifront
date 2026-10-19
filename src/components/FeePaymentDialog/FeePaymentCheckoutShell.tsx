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
import { useTranslation } from "../../i18n";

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
  const { t } = useTranslation();
  return (
    <Box className="paymentProcessing" role="status" aria-live="polite">
      <CircularProgress size={28} thickness={4} />
      <Box>
        <Typography className="paymentProcessingTitle">
          {processing === "wallet"
            ? t("checkout.processing.wallet")
            : processing === "verifying"
              ? t("checkout.processing.verifying")
              : t("checkout.processing.preparing")}
        </Typography>
        <Typography className="paymentProcessingText">
          {processing === "wallet"
            ? t("checkout.feePayment.confirmTransaction")
            : t("checkout.feePayment.keepWindowOpen")}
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
  const { t } = useTranslation();
  const walletMissing = requireWalletForPay && !walletAddress;

  return (
    <>
      <div className="paymentDialogHeader">
        <Typography variant="h6" className="paymentDialogTitle" id={titleId}>
          {t("checkout.paymentCheckout")}
        </Typography>
        <button
          type="button"
          className="paymentDialogClose"
          onClick={onClose}
          aria-label={t("checkout.close")}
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
            {t("checkout.feePayment.connectWalletFirst")}
          </Alert>
        )}
        {busy && <FeePaymentProgress processing={processing} />}
        {children}
      </DialogContent>
      <DialogActions className="paymentDialogActions">
        <Button className="paymentCancelBtn" onClick={onClose} disabled={busy}>
          {t("checkout.cancel")}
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
