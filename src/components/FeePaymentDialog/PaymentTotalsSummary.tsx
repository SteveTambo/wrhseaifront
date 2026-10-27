import React, { type ReactNode } from "react";
import { Box } from "@mui/material";
import { useTranslation } from "../../i18n";
import { formatUsdc } from "../../lib/money";
import type { PaymentTotals } from "../../lib/orderTotals";

interface PaymentTotalsSummaryProps {
  /** The line for what is being paid for, e.g. "Pro access for 30 days". */
  label: string;
  totals: PaymentTotals;
  /** Replaces the USDC total, e.g. with the HBX amount. */
  totalText?: string;
  children?: ReactNode;
}

// The summary card on the fee and donation screens: the amount, VAT when it
// applies, the transaction fee, and the total the wallet will be asked for.
export default function PaymentTotalsSummary({
  label,
  totals,
  totalText,
  children,
}: PaymentTotalsSummaryProps) {
  const { t } = useTranslation();
  const usdc = (amount: number) =>
    t("fees.amountUsdc", { amount: formatUsdc(amount) });
  return (
    <Box className="orderSummaryCard">
      <div className="summaryRow">
        <span>{label}</span>
        <span>{usdc(totals.subtotal)}</span>
      </div>
      {totals.vat > 0 && (
        <div className="summaryRow">
          <span>{t("fees.vat")}</span>
          <span>{usdc(totals.vat)}</span>
        </div>
      )}
      <div className="summaryRow">
        <span>{t("fees.transactionFee")}</span>
        <span>{usdc(totals.fee)}</span>
      </div>
      <div className="summaryRow summaryTotal">
        <span>{t("fees.totalToPay")}</span>
        <span>{totalText ?? usdc(totals.total)}</span>
      </div>
      {children}
    </Box>
  );
}
