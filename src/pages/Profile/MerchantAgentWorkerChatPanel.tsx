import { useEffect, useState } from "react";
import { Divider, Typography } from "@mui/material";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import { config } from "../../config";
import {
  fetchMerchantAgentChatPresence,
  type MerchantAgentChatPresence,
} from "../../api/merchantAgentChatApi";

export function WorkerChatPanel() {
  const { t } = useTranslation();
  const [presence, setPresence] = useState<MerchantAgentChatPresence | null>(
    null,
  );
  useEffect(() => {
    let cancelled = false;
    fetchMerchantAgentChatPresence()
      .then((value) => {
        if (!cancelled) setPresence(value);
      })
      .catch(() => {
        if (!cancelled) setPresence(null);
      });
    return () => {
      cancelled = true;
    };
  }, []);
  const command = "npx wrhse-merchant-agent start";
  const apiUrl = String(config.apiUrl || "").replace(/\/api\/?$/, "");
  return (
    <>
      <Divider className="merchantAgentDivider" />
      <Typography variant="subtitle1" className="merchantAgentSectionTitle">
        {t("agentAccess.workerHeading")}
      </Typography>
      <Typography variant="body2" className="merchantAgentConnectionCopy">
        {t("agentAccess.workerCopy")}
      </Typography>
      <Typography variant="body2" className="merchantAgentConnectionCopy">
        {presence?.online
          ? t("agentAccess.workerOnline")
          : t("agentAccess.workerOffline")}
      </Typography>
      <Typography variant="body2" className="merchantAgentConnectionCopy">
        {t("agentAccess.workerCommand", { command, apiUrl })}
      </Typography>
    </>
  );
}
