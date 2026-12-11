import { useCallback, useEffect, useState } from "react";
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
import {
  activateBuyerAgentSubscription,
  createBuyerAgentSubscriptionIntent,
  fetchBuyerAgentSubscription,
  type BuyerAgentSubscription,
} from "../../api/buyerAgentApi";
import useFeePayment from "../../hooks/payment/useFeePayment";
import FeePaymentDialog from "../../components/FeePaymentDialog/FeePaymentDialog";
import FeePaymentCheckoutShell from "../../components/FeePaymentDialog/FeePaymentCheckoutShell";
import PaymentTotalsSummary from "../../components/FeePaymentDialog/PaymentTotalsSummary";
import { apiErrorMessage } from "../../lib/apiErrorMessage";
import { singleAmountTotals } from "../../lib/orderTotals";
import i18n, { useTranslation } from "../../i18n";
import type { FeeProcessingStep } from "../../hooks/payment/feePaymentTypes";
import "../../components/Cart/Cart.scss";
import "../Profile/MerchantAgentAccess.scss";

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

export default function BuyerAgentSubscriptionPanel({
  subscription,
  onSubscriptionChange,
}: {
  subscription: BuyerAgentSubscription | null;
  onSubscriptionChange: (subscription: BuyerAgentSubscription) => void;
}) {
  const { t } = useTranslation();
  const userId = useSelector(
    (state: { auth?: { user?: { id?: string | number } | null } }) =>
      state.auth?.user?.id,
  );
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(!subscription);
  const [error, setError] = useState("");
  const refresh = useCallback(async () => {
    try {
      setError("");
      const current = await fetchBuyerAgentSubscription();
      onSubscriptionChange(current);
    } catch (caught) {
      setError(apiErrorMessage(caught, i18n.t("fees.agentPro.loadFailed")));
    } finally {
      setLoading(false);
    }
  }, [onSubscriptionChange]);
  useEffect(() => {
    if (!subscription) void refresh();
  }, [refresh, subscription]);
  const fee = subscription?.monthlyPriceUsdc || 5;
  const active = subscription?.tier === "PRO";
  const payment = useFeePayment({
    owner: `buyer-agent-pro:${userId || "buyer"}`,
    open,
    initialStep: "PAY",
    initialMethod: "USDC",
    createIntent: async (idempotencyKey, replaceIntentId) =>
      createBuyerAgentSubscriptionIntent(idempotencyKey, replaceIntentId),
    onPaid: async (paid) => {
      if (!paid.intentId) throw new Error(t("fees.agentPro.intentMissing"));
      await activateBuyerAgentSubscription(paid.intentId);
      await refresh();
    },
    onClose: () => setOpen(false),
    messages: {
      paymentStart: t("fees.agentPro.paymentStart"),
      paidUpdateFailure: t("fees.agentPro.paidUpdateFailure"),
      retryUpdateFailure: t("fees.agentPro.retryUpdateFailure"),
    },
  });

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
                        subscription?.proUntil || Date.now(),
                      ).toLocaleDateString(),
                    })
                  : t("fees.agentPro.freeIncludes", { fee })}
              </Typography>
            </Box>
            <Button
              variant={active ? "outlined" : "contained"}
              onClick={() => setOpen(true)}
            >
              {active ? t("fees.agentPro.extend") : t("fees.agentPro.upgrade")}
            </Button>
          </Box>
        )}
      </Box>
      {open && (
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
      )}
    </>
  );
}
