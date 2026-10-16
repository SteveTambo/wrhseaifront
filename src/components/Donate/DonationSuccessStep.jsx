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
import { formatUsdc } from "../../lib/money";
import { buildSolscanTxUrl } from "../../lib/solanaCluster";
/** @param {any} props */
export function DonationSuccessStep(props) {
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
  const amount = formatUsdc(paidAmount ?? parsedAmount);
  return (
    <>
      <DialogContent className="paymentDialogContent paymentSuccessContent">
        <CheckCircleOutlineIcon className="paymentSuccessIcon" />
        <Typography variant="h6">Thank you!</Typography>
        <Typography variant="body2" sx={{ opacity: 0.75, textAlign: "center" }}>
          {finalizing
            ? `Payment confirmed. Your ${amount} USDC donation is being finalized.`
            : `Your ${amount} USDC donation to ${storeName} is confirmed.`}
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
            Retry finalizing donation
          </Button>
        )}
        {txSignature && (
          <Link
            href={buildSolscanTxUrl(txSignature)}
            target="_blank"
            rel="noopener"
            sx={{ fontSize: 13, mt: 1 }}
          >
            View transaction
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
          Done
        </Button>
      </DialogActions>
    </>
  );
}
