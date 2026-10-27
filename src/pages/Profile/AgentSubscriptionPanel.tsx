import React, {
  useCallback,
  useEffect,
  useState,
  type ComponentProps,
} from "react";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  DialogActions,
  DialogContent,
  Typography,
} from "@mui/material";
import CheckCircleRoundedIcon from "@mui/icons-material/CheckCircleRounded";
import { useSelector } from "react-redux";
import { useOptionalStoreSession } from "../StoreSetup/StoreSessionContext";
import {
  activateMerchantAgentPro,
  createMerchantAgentProIntent,
  fetchMerchantAgentSubscription,
  type MerchantAgentSubscription,
} from "../../api/merchantAgentApi";
import useFeePayment from "../../hooks/payment/useFeePayment";
import FeePaymentDialog from "../../components/FeePaymentDialog/FeePaymentDialog";
import FeePaymentCheckoutShell from "../../components/FeePaymentDialog/FeePaymentCheckoutShell";
import "../../components/Cart/Cart.scss";
import i18n, { useTranslation } from "../../i18n";
import "./MerchantAgentAccess.scss";
import { apiErrorMessage } from "../../lib/apiErrorMessage";
import { singleAmountTotals } from "../../lib/orderTotals";
import { downloadAgentProReceipt } from "../../lib/agentProReceipt";
import PaymentTotalsSummary from "../../components/FeePaymentDialog/PaymentTotalsSummary";

// Downloads the PDF receipt for the last Pro payment.
function ProReceiptButton({ variant }: { variant: "text" | "outlined" }) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState("");
  const download = async () => {
    if (busy) return;
    setBusy(true);
    setFailed("");
    try {
      await downloadAgentProReceipt();
    } catch (caught) {
      setFailed(apiErrorMessage(caught, i18n.t("fees.agentPro.receiptFailed")));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <Button variant={variant} onClick={download} disabled={busy}>
        {busy ? (
          <CircularProgress size={18} />
        ) : (
          t("fees.agentPro.downloadReceipt")
        )}
      </Button>
      {failed && <Alert severity="error">{failed}</Alert>}
    </>
  );
}

type ProCheckoutProps = Pick<
  ComponentProps<typeof FeePaymentCheckoutShell>,
  "paymentMode" | "setPaymentMode" | "error" | "busy" | "processing" | "pay"
> & {
  fee: number;
  paymentError: string | null;
  scanError: string | null;
  close: () => void;
};

function ProCheckout({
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
}: ProCheckoutProps) {
  const { t } = useTranslation();
  return (
    <FeePaymentCheckoutShell
      titleId="agent-pro-payment-title"
      paymentModeName="agent-pro-payment-mode"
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

function AgentProPaymentDialog({
  open,
  fee,
  onClose,
  refresh,
}: {
  open: boolean;
  fee: number;
  onClose: () => void;
  refresh: () => Promise<void>;
}) {
  const { t } = useTranslation();
  const userId = useSelector(
    (state: { auth?: { user?: { id?: string | number } | null } }) =>
      state.auth?.user?.id,
  );
  const tenantSlug = useOptionalStoreSession()?.tenantSlug;
  const owner = `agent-pro:${userId || "merchant"}:${tenantSlug || "store"}`;
  const payment = useFeePayment({
    owner,
    open,
    initialStep: "PAY",
    initialMethod: "USDC",
    createIntent: async (idempotencyKey, replaceIntentId) =>
      createMerchantAgentProIntent(idempotencyKey, replaceIntentId),
    onPaid: async (paid) => {
      if (!paid.intentId) throw new Error(t("fees.agentPro.intentMissing"));
      await activateMerchantAgentPro(paid.intentId);
      await refresh();
    },
    onClose,
    messages: {
      paymentStart: t("fees.agentPro.paymentStart"),
      paidUpdateFailure: t("fees.agentPro.paidUpdateFailure"),
      retryUpdateFailure: t("fees.agentPro.retryUpdateFailure"),
    },
  });

  return (
    <FeePaymentDialog
      open={open}
      titleId="agent-pro-payment-title"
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
        <ProCheckout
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
              id="agent-pro-payment-title"
            >
              {t("fees.agentPro.planActive")}
            </Typography>
            <Typography className="agentProSuccessCopy">
              {t("fees.agentPro.active")}
            </Typography>
          </DialogContent>
          <DialogActions className="paymentDialogActions">
            <ProReceiptButton variant="outlined" />
            <Button className="paymentDoneBtn" onClick={payment.close}>
              {t("fees.done")}
            </Button>
          </DialogActions>
        </>
      }
    />
  );
}

export default function AgentSubscriptionPanel() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [subscription, setSubscription] =
    useState<MerchantAgentSubscription | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const refresh = useCallback(async () => {
    try {
      setError("");
      setSubscription(await fetchMerchantAgentSubscription());
    } catch (caught) {
      setError(apiErrorMessage(caught, i18n.t("fees.agentPro.loadFailed")));
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    refresh();
  }, [refresh]);
  const fee = subscription?.monthlyPriceUsdc || 5;
  const active = subscription?.tier === "PRO";
  return (
    <>
      <Box
        className="teamPanel subscriptionPanel"
        aria-label={t("fees.agentPro.panelLabel")}
      >
        <span className="subscriptionPanelEyebrow">
          {t("fees.agentPro.eyebrow")}
        </span>
        <Typography
          variant="h6"
          className="subscriptionPanelTitle profileUndergroundHeading"
        >
          {t("fees.agentPro.title")}
        </Typography>
        <Typography
          variant="body2"
          color="text.secondary"
          className="subscriptionPanelIntro"
        >
          {t("fees.agentPro.intro")}
        </Typography>
        {error && <Alert severity="error">{error}</Alert>}
        {loading ? (
          <CircularProgress size={24} />
        ) : (
          <Box
            className="subscriptionPlanCard"
            aria-label={t("fees.agentPro.currentPlan")}
          >
            <Box>
              <Typography className="subscriptionPlanName">
                {active
                  ? t("fees.agentPro.planActive")
                  : t("fees.agentPro.planFree")}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {active
                  ? t("fees.agentPro.activeUntil", {
                      date: new Date(
                        subscription.proUntil || Date.now(),
                      ).toLocaleDateString(),
                    })
                  : t("fees.agentPro.freeIncludes", { fee })}
              </Typography>
            </Box>
            <Box className="subscriptionPlanActions">
              <Button
                variant={active ? "outlined" : "contained"}
                onClick={() => setOpen(true)}
              >
                {active
                  ? t("fees.agentPro.extend")
                  : t("fees.agentPro.upgrade")}
              </Button>
              {subscription?.hasReceipt && <ProReceiptButton variant="text" />}
            </Box>
          </Box>
        )}
      </Box>
      {open && (
        <AgentProPaymentDialog
          open={open}
          fee={fee}
          onClose={() => setOpen(false)}
          refresh={refresh}
        />
      )}
    </>
  );
}
