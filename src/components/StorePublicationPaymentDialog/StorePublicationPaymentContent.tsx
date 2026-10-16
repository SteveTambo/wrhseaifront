import React from "react";
import {
  Box,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Typography,
} from "@mui/material";
import { formatHbx, formatUsdc } from "../../lib/money";
import FeePaymentCheckoutShell from "../FeePaymentDialog/FeePaymentCheckoutShell";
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
    <FeePaymentCheckoutShell
      titleId="public-store-payment-title"
      paymentModeName="publication-payment-mode"
      statusLabel={renewal ? "Renewal" : "Application"}
      statusValue="Public store listing"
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
          : `Pay with ${paymentMethod === "HBX" ? "$HBX" : "USDC"}`
      }
    >
      <PublicationFeeSummary
        feeAmount={feeAmount}
        usdcToHbxRate={usdcToHbxRate}
        paymentMethod={paymentMethod}
      />
      <FormControl fullWidth margin="dense" className="modernField">
        <InputLabel id="publication-payment-method-label">Pay with</InputLabel>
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
    </FeePaymentCheckoutShell>
  );
}
