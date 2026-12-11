import {
  Button,
  DialogActions,
  DialogContent,
  Typography,
} from "@mui/material";
import CheckCircleRoundedIcon from "@mui/icons-material/CheckCircleRounded";
import FeePaymentDialog from "../../components/FeePaymentDialog/FeePaymentDialog";
import FeePaymentCheckoutShell from "../../components/FeePaymentDialog/FeePaymentCheckoutShell";
import PaymentTotalsSummary from "../../components/FeePaymentDialog/PaymentTotalsSummary";
import useFeePayment from "../../hooks/payment/useFeePayment";
import type { FeeProcessingStep } from "../../hooks/payment/feePaymentTypes";
import { singleAmountTotals } from "../../lib/orderTotals";
import { useTranslation } from "../../i18n";
import "../../components/Cart/Cart.scss";

function BuyerProCheckout({
  fee,
  paymentMode,
  setPaymentMode,
  error,
  paymentError,
  scanError,
  busy,
  processing,
  close,
  pay,
}: {
  fee: number;
  paymentMode: "wallet" | "scan";
  setPaymentMode: (mode: "wallet" | "scan") => void;
  error: string | null;
  paymentError: string | null;
  scanError: string | null;
  busy: boolean;
  processing: FeeProcessingStep | null;
  close: () => void;
  pay: () => void;
}) {
  const { t } = useTranslation();
  return (
    <FeePaymentCheckoutShell
      titleId="buyer-agent-pro-payment-title"
      paymentModeName="buyer-agent-pro-payment-mode"
      statusLabel={t("fees.agentPro.label")}
      statusValue={t("fees.agentPro.value")}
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
          : t("fees.payWithToken", { token: "USDC" })
      }
    >
      <PaymentTotalsSummary
        label={t("fees.agentPro.summary")}
        totals={singleAmountTotals(fee, { vat: true })}
      />
      <Typography variant="body2" color="text.secondary">
        {t("fees.agentPro.note")}
      </Typography>
    </FeePaymentCheckoutShell>
  );
}

export default function BuyerAgentProDialog({
  open,
  fee,
  payment,
}: {
  open: boolean;
  fee: number;
  payment: ReturnType<typeof useFeePayment>;
}) {
  const { t } = useTranslation();
  if (!open) return null;
  return (
    <FeePaymentDialog
      open={open}
      titleId="buyer-agent-pro-payment-title"
      step={payment.step}
      scan={payment.scanFlow.scan}
      scanWaiting={payment.scanFlow.scanWaiting}
      scanLoading={payment.scanFlow.loading}
      scanError={payment.scanFlow.error}
      error={payment.error}
      busy={payment.busy}
      pendingMessage={t("fees.agentPro.pending")}
      retryLabel={t("fees.agentPro.retry")}
      transaction={payment.paidFee?.txSignature}
      scanConfirmationText={t("fees.agentPro.keepOpen")}
      onClose={payment.close}
      onRecheck={payment.scanFlow.resumeScan}
      onNewCode={payment.newCode}
      onCancelPayment={payment.cancelScanPayment}
      onRetry={payment.retryUpdate}
      payContent={
        <BuyerProCheckout
          fee={fee}
          paymentMode={payment.paymentMode}
          setPaymentMode={payment.setPaymentMode}
          error={payment.error}
          paymentError={payment.paymentFlow.error}
          scanError={payment.scanFlow.error}
          busy={payment.busy}
          processing={payment.processing}
          close={payment.close}
          pay={payment.pay}
        />
      }
      successContent={
        <>
          <DialogContent className="paymentDialogContent agentProSuccess">
            <span className="agentProSuccessMark" aria-hidden="true">
              <CheckCircleRoundedIcon />
            </span>
            <span className="agentProSuccessEyebrow">
              {t("fees.agentPro.label")}
            </span>
            <Typography
              component="h2"
              className="agentProSuccessTitle"
              id="buyer-agent-pro-payment-title"
            >
              {t("fees.agentPro.planActive")}
            </Typography>
            <Typography className="agentProSuccessCopy">
              {t("fees.agentPro.active")}
            </Typography>
          </DialogContent>
          <DialogActions className="paymentDialogActions">
            <Button className="paymentDoneBtn" onClick={payment.close}>
              {t("fees.done")}
            </Button>
          </DialogActions>
        </>
      }
    />
  );
}
