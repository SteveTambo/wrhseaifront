import { useEffect, useState } from "react";
import { Alert, Box, CircularProgress, Typography } from "@mui/material";
import { useTranslation } from "../../i18n";
import i18n from "../../i18n";
import {
  fetchMerchantAgentProReceipts,
  type MerchantAgentProReceipt,
} from "../../api/merchantAgentApi";
import { apiErrorMessage } from "../../lib/apiErrorMessage";
import AgentReceiptDownloadButton from "./AgentReceiptDownloadButton";

function formatAmount(amount: number) {
  return `${amount.toFixed(2)} USDC`;
}

function receiptDate(paidAt: string | null, language: string) {
  if (!paidAt) return i18n.t("fees.agentPro.receiptDateUnavailable");
  const date = new Date(paidAt);
  if (!Number.isFinite(date.getTime()))
    return i18n.t("fees.agentPro.receiptDateUnavailable");
  return new Intl.DateTimeFormat(language, {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

function ReceiptRow({ receipt }: { receipt: MerchantAgentProReceipt }) {
  const { t, i18n: translation } = useTranslation();
  const date = receiptDate(receipt.paidAt, translation.language);
  return (
    <Box component="li" className="subscriptionReceiptRow">
      <Box className="subscriptionReceiptCopy">
        <Typography className="subscriptionReceiptName">
          {t("fees.agentPro.receiptItem")}
        </Typography>
        <Typography className="subscriptionReceiptMeta" variant="body2">
          {t("fees.agentPro.receiptPaidDetails", {
            date,
            method: receipt.paymentMethod,
          })}
        </Typography>
        <Typography className="subscriptionReceiptBreakdown" variant="body2">
          {t("fees.agentPro.receiptAmountDetails", {
            net: formatAmount(receipt.netAmount),
            vat: formatAmount(receipt.vatAmount),
            fee: formatAmount(receipt.transactionFee),
          })}
        </Typography>
      </Box>
      <Box className="subscriptionReceiptActions">
        <Typography className="subscriptionReceiptTotal">
          {formatAmount(receipt.total)}
        </Typography>
        <AgentReceiptDownloadButton
          receipt={receipt}
          variant="text"
          label={t("fees.agentPro.downloadReceiptFor", { date })}
        />
      </Box>
    </Box>
  );
}

export default function AgentSubscriptionReceipts({
  refreshKey,
}: {
  refreshKey: number;
}) {
  const { t } = useTranslation();
  const [receipts, setReceipts] = useState<MerchantAgentProReceipt[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    fetchMerchantAgentProReceipts()
      .then((payments) => {
        if (active) setReceipts(payments);
      })
      .catch((caught) => {
        if (active) {
          setError(
            apiErrorMessage(caught, i18n.t("fees.agentPro.receiptsLoadFailed")),
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refreshKey]);

  return (
    <Box
      component="section"
      className="subscriptionReceipts"
      aria-label={t("fees.agentPro.receiptsTitle")}
    >
      <Typography className="subscriptionReceiptsTitle" variant="subtitle1">
        {t("fees.agentPro.receiptsTitle")}
      </Typography>
      {error && <Alert severity="error">{error}</Alert>}
      {loading ? (
        <CircularProgress size={22} />
      ) : receipts.length ? (
        <Box component="ul" className="subscriptionReceiptList">
          {receipts.map((receipt) => (
            <ReceiptRow key={receipt.intentId} receipt={receipt} />
          ))}
        </Box>
      ) : (
        !error && (
          <Typography variant="body2" color="text.secondary">
            {t("fees.agentPro.receiptsEmpty")}
          </Typography>
        )
      )}
    </Box>
  );
}
