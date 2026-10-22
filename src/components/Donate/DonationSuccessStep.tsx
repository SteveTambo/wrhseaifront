import React from "react";
import {
  Alert,
  Button,
  DialogActions,
  DialogContent,
  Link,
  Typography,
} from "@mui/material";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import { useTranslation } from "../../i18n";
import { formatUsdc } from "../../lib/money";
import { buildSolscanTxUrl } from "../../lib/solanaCluster";
import type { DonationRecord } from "../../hooks/payment/useDonationOrderRecords";
type DonationSuccessStepProps = {
  finalizing: boolean;
  paidAmount: number | null;
  parsedAmount: number;
  storeName: string;
  pendingRecord: DonationRecord | null;
  error: string | null;
  recordDonation: (record: DonationRecord) => Promise<boolean>;
  txSignature: string | null;
  onClose: () => void;
};

export function DonationSuccessStep(props: DonationSuccessStepProps) {
  const {
    finalizing,
    paidAmount,
    parsedAmount,
    storeName,
    pendingRecord,
    error,
    recordDonation,
    txSignature,
    onClose,
  } = props;
  const { t } = useTranslation();
  const amount = formatUsdc(paidAmount ?? parsedAmount);
  return (
    <>
      <DialogContent className="paymentDialogContent paymentSuccessContent">
        <CheckCircleOutlineIcon className="paymentSuccessIcon" />
        <Typography variant="h6">{t("donate.thankYou")}</Typography>
        <Typography variant="body2" sx={{ opacity: 0.75, textAlign: "center" }}>
          {finalizing
            ? t("donate.finalizing", { amount })
            : t("donate.confirmed", { amount, storeName })}
        </Typography>
        {pendingRecord && !finalizing && error && (
          <Alert severity="info" sx={{ textAlign: "left" }}>
            {error}
          </Alert>
        )}
        {pendingRecord && !finalizing && (
          <Button
            variant="outlined"
            onClick={() => recordDonation(pendingRecord)}
          >
            {t("donate.retryFinalizing")}
          </Button>
        )}
        {txSignature && (
          <Link
            href={buildSolscanTxUrl(txSignature)}
            target="_blank"
            rel="noopener"
            sx={{ fontSize: 13, mt: 1 }}
          >
            {t("donate.viewTransaction")}
          </Link>
        )}
      </DialogContent>
      <DialogActions className="paymentDialogActions paymentSuccessActions">
        <Button
          variant="contained"
          className="donate-pay-btn"
          onClick={onClose}
          disabled={finalizing}
        >
          {t("donate.done")}
        </Button>
      </DialogActions>
    </>
  );
}
