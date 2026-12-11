import { Stack } from "@mui/material";
import MenuBookOutlinedIcon from "@mui/icons-material/MenuBookOutlined";
import type { BuyerAgentSubscription } from "../../api/buyerAgentApi";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";

export default function CustomerAgentAccessHeader({
  subscription,
}: {
  subscription: BuyerAgentSubscription | null;
}) {
  const { t } = useTranslation();
  const isPro = subscription?.tier === "PRO";
  return (
    <header className="merchantDocsHeader">
      <div>
        <span className="merchantDocsEyebrow">
          {t("customerWorkspace.workspace")}
        </span>
        <h1 id="buyer-agent-access-title">
          {t("customerWorkspace.connectAgent")}
        </h1>
        <Stack
          direction="row"
          alignItems="center"
          spacing={1}
          className="merchantAgentPlanActions"
        >
          <span
            className={`agentTierBadge ${isPro ? "agentTierBadge--pro" : ""}`}
            aria-label={t("agentAccess.tierLabel", {
              tier: isPro
                ? t("agentAccess.tierPro")
                : t("agentAccess.tierFree"),
            })}
          >
            {t("agentAccess.planBadge", {
              tier: isPro
                ? t("agentAccess.tierPro")
                : t("agentAccess.tierFree"),
            })}
          </span>
        </Stack>
        <p>{t("customerWorkspace.instructionsSummary")}</p>
      </div>
      <div className="merchantDocsHeaderArt" aria-hidden="true">
        <span className="merchantDocsHeaderPlanet" />
        <span className="merchantDocsHeaderOrbit" />
        <span className="merchantDocsHeaderMark">
          <MenuBookOutlinedIcon />
        </span>
      </div>
    </header>
  );
}
