import React from "react";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  DialogActions,
  DialogContent,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Typography,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import { formatHbx, formatUsdc } from "../../lib/money";
import PaymentModeChoice from "../Cart/PaymentModeChoice";
import type {
  FeePaymentMethod,
  FeeProcessingStep,
} from "../../hooks/payment/feePaymentTypes";
import StorePublicationSuccessContent from "./StorePublicationSuccessContent";

export interface PublicationReceipt {
  orderId: string;
  date: Date;
  paymentMethod: FeePaymentMethod;
  txSignature?: string;
  walletAddress: string | null;
  customer: { name: string; email: string };
  items: { quantity: number; title: string; unitPriceUsdc: number }[];
  totals: { subtotal: number; vat: number; fee: number; total: number };
}

interface StorePublicationPaymentContentProps {
  success: boolean;
  feeAmount: number;
  usdcToHbxRate: number;
  renewal: boolean;
  paymentMode: "wallet" | "scan";
  setPaymentMode: (value: "wallet" | "scan") => void;
  paymentMethod: FeePaymentMethod;
  setPaymentMethod: (method: FeePaymentMethod) => void;
  error: string | null;
  paymentError: string | null;
  scanError: string | null;
  busy: boolean;
  processing: FeeProcessingStep | null;
  close: () => void;
  pay: () => void;
  receipt: PublicationReceipt | null;
  downloadingReceipt: boolean;
  downloadReceipt: () => void;
}

function PublicationFeeSummary({
  feeAmount,
  usdcToHbxRate,
  paymentMethod,
}: Pick<
  StorePublicationPaymentContentProps,
  "feeAmount" | "usdcToHbxRate" | "paymentMethod"
>) {
  return (
    <Box className="orderSummaryCard">
      <div className="summaryRow">
        <span>One year on the marketplace</span>
        <span>{formatUsdc(feeAmount)} USDC</span>
      </div>
      <div className="summaryRow summaryTotal">
        <span>Total to pay</span>
        <span>
          {paymentMethod === "HBX" && usdcToHbxRate > 0
            ? `${formatHbx(feeAmount * usdcToHbxRate)} HBX`
            : `${formatUsdc(feeAmount)} USDC`}
        </span>
      </div>
      {paymentMethod === "HBX" && usdcToHbxRate > 0 && (
        <div className="summaryNote">
          USDC equivalent: {formatUsdc(feeAmount)} USDC
        </div>
      )}
    </Box>
  );
}

export default function StorePublicationPaymentContent({
  success,
  feeAmount,
  usdcToHbxRate,
  renewal,
  paymentMode,
  setPaymentMode,
  paymentMethod,
  setPaymentMethod,
  error,
  paymentError,
  scanError,
  busy,
  processing,
  close,
  pay,
  receipt,
  downloadingReceipt,
  downloadReceipt,
}: StorePublicationPaymentContentProps) {
  if (success) {
    return (
      <StorePublicationSuccessContent
        feeAmount={feeAmount}
        usdcToHbxRate={usdcToHbxRate}
        paymentMethod={paymentMethod}
        error={error}
        close={close}
        receipt={receipt}
        downloadingReceipt={downloadingReceipt}
        downloadReceipt={downloadReceipt}
      />
    );
  }

  return (
    <>
      <div className="paymentDialogHeader">
        <Typography
          variant="h6"
          className="paymentDialogTitle"
          id="public-store-payment-title"
        >
          WRHSE Payment Checkout
        </Typography>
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
        <Box className="walletStatusRow">
          <span className="walletStatusLabel">
            {renewal ? "Renewal" : "Application"}
          </span>
          <span className="walletStatusValue">Public store listing</span>
        </Box>
        <PaymentModeChoice
          name="publication-payment-mode"
          value={paymentMode}
          onChange={(value) => setPaymentMode(value as "wallet" | "scan")}
          disabled={busy}
        />
        {(error || paymentError || scanError) && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error || paymentError || scanError}
          </Alert>
        )}
        {busy && (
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
        )}
        <PublicationFeeSummary
          feeAmount={feeAmount}
          usdcToHbxRate={usdcToHbxRate}
          paymentMethod={paymentMethod}
        />
        <FormControl fullWidth margin="dense" className="modernField">
          <InputLabel id="publication-payment-method-label">
            Pay with
          </InputLabel>
          <Select
            labelId="publication-payment-method-label"
            label="Pay with"
            value={paymentMethod}
            onChange={(event) =>
              setPaymentMethod(event.target.value as FeePaymentMethod)
            }
            disabled={busy}
          >
            <MenuItem value="USDC">USDC</MenuItem>
            {usdcToHbxRate > 0 && <MenuItem value="HBX">$HBX</MenuItem>}
          </Select>
        </FormControl>
        <Typography variant="body2" color="text.secondary">
          {renewal
            ? "Your payment is sent to WRHSE and covers your public listing for another year once the transaction is verified."
            : "Your payment is sent to WRHSE and covers one year of public listing. Your store is submitted for public review after the transaction is verified."}
        </Typography>
      </DialogContent>
      <DialogActions className="paymentDialogActions">
        <Button className="paymentCancelBtn" onClick={close} disabled={busy}>
          Cancel
        </Button>
        <Button className="paymentDoneBtn" onClick={pay} disabled={busy}>
          {busy ? (
            <CircularProgress size={16} color="inherit" />
          ) : paymentMode === "scan" ? (
            "Scan to pay"
          ) : (
            `Pay with ${paymentMethod === "HBX" ? "$HBX" : "USDC"}`
          )}
        </Button>
      </DialogActions>
    </>
  );
}
