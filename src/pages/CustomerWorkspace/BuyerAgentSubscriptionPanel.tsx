import { useCallback, useEffect, useState } from "react";
import { Alert, Box, Button, Skeleton, Typography } from "@mui/material";
import { useSelector } from "react-redux";
import {
  activateBuyerAgentSubscription,
  createBuyerAgentSubscriptionIntent,
  fetchBuyerAgentSubscription,
  type BuyerAgentSubscription,
} from "../../api/buyerAgentApi";
import useFeePayment from "../../hooks/payment/useFeePayment";
import { apiErrorMessage } from "../../lib/apiErrorMessage";
import i18n, { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import "../Profile/MerchantAgentAccess.scss";
import BuyerAgentProDialog from "./BuyerAgentProDialog";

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
          {t("customerWorkspace.agentPlanEyebrow")}
        </span>
        <Typography variant="h6" className="subscriptionPanelTitle">
          {t("customerWorkspace.agentPlanTitle")}
        </Typography>
        <Typography
          variant="body2"
          color="text.secondary"
          className="subscriptionPanelIntro"
        >
          {t("customerWorkspace.agentPlanIntro")}
        </Typography>
        {error && <Alert severity="error">{error}</Alert>}
        {loading ? (
          <Box
            className="subscriptionPlanSkeleton"
            role="status"
            aria-label={t("customerWorkspace.agentPlanTitle")}
            aria-busy="true"
          >
            <Skeleton variant="text" width="58%" height={22} />
            <Skeleton variant="text" width="82%" height={20} />
            <Skeleton variant="rounded" width="100%" height={40} />
          </Box>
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
                  : t("customerWorkspace.agentPlanFree", { fee })}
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
      <BuyerAgentProDialog open={open} fee={fee} payment={payment} />
    </>
  );
}
