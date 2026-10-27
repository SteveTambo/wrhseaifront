import React from "react";
import {
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Typography,
} from "@mui/material";
import { useTranslation } from "../../i18n";
import { formatHbx, formatUsdc } from "../../lib/money";
import { singleAmountTotals } from "../../lib/orderTotals";
import FeePaymentCheckoutShell from "../FeePaymentDialog/FeePaymentCheckoutShell";
import PaymentTotalsSummary from "../FeePaymentDialog/PaymentTotalsSummary";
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
  const { t } = useTranslation();
  const totals = singleAmountTotals(feeAmount);
  const inHbx = paymentMethod === "HBX" && usdcToHbxRate > 0;
  return (
    <PaymentTotalsSummary
      label={t("fees.publication.oneYear")}
      totals={totals}
      totalText={
        inHbx
          ? t("fees.amountHbx", {
              amount: formatHbx(totals.total * usdcToHbxRate),
            })
          : undefined
      }
    >
      {inHbx && (
        <div className="summaryNote">
          {t("checkout.usdcEquivalent", { amount: formatUsdc(totals.total) })}
        </div>
      )}
    </PaymentTotalsSummary>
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
  const { t } = useTranslation();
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
      statusLabel={
        renewal
          ? t("fees.publication.renewal")
          : t("fees.publication.application")
      }
      statusValue={t("fees.publication.listing")}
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
          : t("fees.payWithToken", {
              token: paymentMethod === "HBX" ? "$HBX" : "USDC",
            })
      }
    >
      <PublicationFeeSummary
        feeAmount={feeAmount}
        usdcToHbxRate={usdcToHbxRate}
        paymentMethod={paymentMethod}
      />
      <FormControl fullWidth margin="dense" className="modernField">
        <InputLabel id="publication-payment-method-label">
          {t("fees.payWith")}
        </InputLabel>
        <Select
          labelId="publication-payment-method-label"
          label={t("fees.payWith")}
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
          ? t("fees.publication.renewalNote")
          : t("fees.publication.applicationNote")}
      </Typography>
    </FeePaymentCheckoutShell>
  );
}
