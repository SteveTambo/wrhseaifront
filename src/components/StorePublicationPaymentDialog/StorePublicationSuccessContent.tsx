import React from "react";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  DialogActions,
  DialogContent,
  Link,
  Typography,
} from "@mui/material";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import CloseIcon from "@mui/icons-material/Close";
import { buildSolscanTxUrl } from "../../lib/solanaCluster";
import { formatHbx, formatUsdc } from "../../lib/money";
import type { FeePaymentMethod } from "../../hooks/payment/feePaymentTypes";
import type { PublicationReceipt } from "./StorePublicationPaymentContent";

interface StorePublicationSuccessContentProps {
  feeAmount: number;
  usdcToHbxRate: number;
  paymentMethod: FeePaymentMethod;
  error: string | null;
  close: () => void;
  receipt: PublicationReceipt | null;
  downloadingReceipt: boolean;
  downloadReceipt: () => void;
}

export default function StorePublicationSuccessContent({
  feeAmount,
  usdcToHbxRate,
  paymentMethod,
  error,
  close,
  receipt,
  downloadingReceipt,
  downloadReceipt,
}: StorePublicationSuccessContentProps) {
  return (
    <>
      <div className="paymentDialogHeader paymentDialogHeader--minimal">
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
        <Box
          display="flex"
          flexDirection="column"
          alignItems="center"
          textAlign="center"
          py={1}
          gap={1.5}
        >
          <CheckCircleOutlineIcon
            sx={{ fontSize: 56, color: "success.main" }}
          />
          <Typography variant="h5" fontWeight={700}>
            Payment Successful!
          </Typography>
          {error && (
            <Alert severity="error" sx={{ textAlign: "left" }}>
              {error}
            </Alert>
          )}
          <Typography variant="body1" color="text.secondary">
            Your{" "}
            {paymentMethod === "HBX" && usdcToHbxRate > 0
              ? `${formatHbx(feeAmount * usdcToHbxRate)} HBX`
              : `${formatUsdc(feeAmount)} USDC`}{" "}
            annual fee was confirmed. A receipt has been sent to your account
            email.
          </Typography>
          {receipt?.txSignature && (
            <Typography variant="caption" color="text.disabled">
              Tx:{" "}
              <Link
                href={buildSolscanTxUrl(receipt.txSignature)}
                target="_blank"
                rel="noopener noreferrer"
                underline="hover"
              >
                {receipt.txSignature.slice(0, 16)}…
              </Link>
            </Typography>
          )}
        </Box>
      </DialogContent>
      <DialogActions className="paymentDialogActions paymentSuccessActions">
        <Button
          className="paymentDoneBtn"
          onClick={downloadReceipt}
          disabled={downloadingReceipt}
        >
          {downloadingReceipt ? (
            <CircularProgress size={16} color="inherit" />
          ) : (
            "Download receipt copy"
          )}
        </Button>
        <Button className="paymentCancelBtn" onClick={close}>
          Done
        </Button>
      </DialogActions>
    </>
  );
}
