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
import { useTranslation } from "../../i18n";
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
  const { t } = useTranslation();
  return (
    <>
      <div className="paymentDialogHeader paymentDialogHeader--minimal">
        <button
          type="button"
          className="paymentDialogClose"
          onClick={close}
          aria-label={t("fees.close")}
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
            {t("fees.publication.paymentSuccessful")}
          </Typography>
          {error && (
            <Alert severity="error" sx={{ textAlign: "left" }}>
              {error}
            </Alert>
          )}
          <Typography variant="body1" color="text.secondary">
            {t("fees.publication.feeConfirmed", {
              amount:
                paymentMethod === "HBX" && usdcToHbxRate > 0
                  ? t("fees.amountHbx", {
                      amount: formatHbx(feeAmount * usdcToHbxRate),
                    })
                  : t("fees.amountUsdc", { amount: formatUsdc(feeAmount) }),
            })}
          </Typography>
          {receipt?.txSignature && (
            <Typography variant="caption" color="text.disabled">
              {t("fees.publication.transactionShort")}{" "}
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
            t("fees.publication.downloadReceipt")
          )}
        </Button>
        <Button className="paymentCancelBtn" onClick={close}>
          {t("fees.done")}
        </Button>
      </DialogActions>
    </>
  );
}
