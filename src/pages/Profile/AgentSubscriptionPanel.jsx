import React, { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  DialogContent,
  Typography,
} from "@mui/material";
import { useSelector } from "react-redux";
import { useOptionalStoreSession } from "../StoreSetup/StoreSessionContext";
import {
  activateMerchantAgentPro,
  createMerchantAgentProIntent,
  fetchMerchantAgentSubscription,
} from "../../api/merchantAgentApi";
import useFeePayment from "../../hooks/payment/useFeePayment";
import FeePaymentDialog from "../../components/FeePaymentDialog/FeePaymentDialog";
import FeePaymentCheckoutShell from "../../components/FeePaymentDialog/FeePaymentCheckoutShell";
import "./MerchantAgentAccess.scss";

/** @param {any} props */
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
}) {
  return (
    <FeePaymentCheckoutShell
      titleId="agent-pro-payment-title"
      paymentModeName="agent-pro-payment-mode"
      statusLabel="Subscription"
      statusValue="WRHSE AI agents Pro · 30 days"
      paymentMode={paymentMode}
      setPaymentMode={setPaymentMode}
      error={error || paymentError || scanError}
      busy={busy}
      processing={processing}
      onClose={close}
      pay={pay}
      paymentLabel={paymentMode === "scan" ? "Scan to pay" : "Pay with USDC"}
    >
      <Box className="orderSummaryCard">
        <div className="summaryRow">
          <span>Pro access for 30 days</span>
          <span>{fee} USDC</span>
        </div>
        <div className="summaryRow summaryTotal">
          <span>Total to pay</span>
          <span>{fee} USDC</span>
        </div>
      </Box>
      <Typography variant="body2" color="text.secondary">
        Payment goes to WRHSE. Your wallet must hold USDC on Solana.
      </Typography>
    </FeePaymentCheckoutShell>
  );
}

/** @param {{ open: boolean, fee: number, onClose: () => void, refresh: () => Promise<void> }} props */
function AgentProPaymentDialog({ open, fee, onClose, refresh }) {
  const userId = useSelector(
    (/** @type {any} */ state) => state.auth?.user?.id,
  );
  const tenantSlug = useOptionalStoreSession()?.tenantSlug;
  const owner = `agent-pro:${userId || "merchant"}:${tenantSlug || "store"}`;
  const payment = useFeePayment({
    owner,
    open,
    initialStep: "PAY",
    initialMethod: "USDC",
    createIntent: async (idempotencyKey) =>
      createMerchantAgentProIntent(idempotencyKey),
    onPaid: async (paid) => {
      if (!paid.intentId) throw new Error("The payment intent is missing.");
      await activateMerchantAgentPro(paid.intentId);
      await refresh();
    },
    onClose,
    messages: {
      paymentStart: "Could not start the Pro payment. Please try again.",
      paidUpdateFailure:
        "Payment confirmed, but Pro access did not activate. Retry below without paying again.",
      retryUpdateFailure:
        "Pro access still did not activate. Contact WRHSE support with the transaction signature.",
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
      pendingMessage="Your payment was detected, but Pro access is not active yet. Retry the activation below."
      retryLabel="Activate Pro"
      transaction={payment.paidFee?.txSignature}
      scanConfirmationText="Keep this open while WRHSE verifies the payment and activates Pro."
      onClose={payment.close}
      onRecheck={payment.scanFlow.resumeScan}
      onNewCode={payment.newCode}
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
        <DialogContent>
          <Alert severity="success">
            Pro is active. Your agent keys now have access to their Pro
            permissions.
          </Alert>
          <Button sx={{ mt: 2 }} onClick={payment.close}>
            Done
          </Button>
        </DialogContent>
      }
    />
  );
}

export default function AgentSubscriptionPanel() {
  const [open, setOpen] = useState(false);
  const [subscription, setSubscription] = useState(
    /** @type {import("../../api/merchantAgentApi").MerchantAgentSubscription | null} */ (
      null
    ),
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const refresh = useCallback(async () => {
    try {
      setError("");
      setSubscription(await fetchMerchantAgentSubscription());
    } catch (/** @type {any} */ caught) {
      setError(
        caught?.response?.data?.message ||
          "Could not load subscription details.",
      );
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
        aria-label="Agent subscription"
      >
        <span className="subscriptionPanelEyebrow">WRHSE AI agents</span>
        <Typography
          variant="h6"
          className="subscriptionPanelTitle profileUndergroundHeading"
        >
          Subscriptions
        </Typography>
        <Typography
          variant="body2"
          color="text.secondary"
          className="subscriptionPanelIntro"
        >
          Manage the plan that controls what your connected AI agents can do.
        </Typography>
        {error && <Alert severity="error">{error}</Alert>}
        {loading ? (
          <CircularProgress size={24} />
        ) : (
          <Box className="subscriptionPlanCard" aria-label="Current plan">
            <Box className="subscriptionPlanText">
              <Typography className="subscriptionPlanName">
                {active ? "Pro is active" : "Free plan"}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {active
                  ? `Pro access is available through ${new Date(subscription.proUntil || Date.now()).toLocaleDateString()}.`
                  : `Free includes store and marketplace reads, private draft management, and optional order, ticket, and buyer conversation reads. Pro is ${fee} USDC every 30 days.`}
              </Typography>
            </Box>
            <Button
              variant={active ? "outlined" : "contained"}
              onClick={() => setOpen(true)}
            >
              {active ? "Extend Pro" : "Upgrade to Pro"}
            </Button>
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
