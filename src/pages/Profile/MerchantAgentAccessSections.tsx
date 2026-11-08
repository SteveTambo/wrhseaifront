import React, { useEffect, useState } from "react";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  Divider,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import ContentCopyRounded from "@mui/icons-material/ContentCopyRounded";
import RefreshRounded from "@mui/icons-material/RefreshRounded";
import DeleteOutlineRounded from "@mui/icons-material/DeleteOutlineRounded";
import { config } from "../../config";
import {
  fetchMerchantAgentChatPresence,
  type MerchantAgentChatPresence,
} from "../../api/merchantAgentChatApi";
import useMerchantAgentAccess, {
  isFreeAgentScope,
} from "./useMerchantAgentAccess";

type AgentAccess = ReturnType<typeof useMerchantAgentAccess>;

export function AgentActivity({ access }: { access: AgentAccess }) {
  const { t } = useTranslation();
  return (
    <>
      <Divider className="merchantAgentDivider" />
      <Typography variant="subtitle1" className="merchantAgentSectionTitle">
        {t("agentAccess.recentActions")}
      </Typography>
      {access.actions.length ? (
        <Stack spacing={1} className="merchantAgentKeyList">
          {access.actions.map((action) => (
            <Box key={action.id} className="merchantAgentKeyCard">
              <Typography variant="body2" fontWeight={700}>
                {action.keyName}: {action.toolName}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {action.targetId
                  ? t("agentAccess.actionTarget", { id: action.targetId })
                  : t("agentAccess.noActionTarget")}{" "}
                · {new Date(action.createdAt).toLocaleString()}
                {!action.allowed ? ` · ${t("agentAccess.actionBlocked")}` : ""}
              </Typography>
            </Box>
          ))}
        </Stack>
      ) : (
        <Typography variant="body2" className="merchantAgentEmpty">
          {t("agentAccess.noRecentActions")}
        </Typography>
      )}
    </>
  );
}

function AgentKeyCard({
  access,
  agentKey,
}: {
  access: AgentAccess;
  agentKey: AgentAccess["keys"][number];
}) {
  const { t } = useTranslation();
  const active = !agentKey.revokedAt;
  const activeScopes =
    access.subscription?.tier === "PRO"
      ? agentKey.scopes
      : agentKey.scopes.filter(isFreeAgentScope);
  return (
    <Box className="merchantAgentKeyCard">
      <Stack
        direction={{ xs: "column", sm: "row" }}
        justifyContent="space-between"
        gap={1}
      >
        <Box>
          <Stack direction="row" gap={1} alignItems="center" flexWrap="wrap">
            <Typography className="merchantAgentKeyName">
              {agentKey.name}
            </Typography>
            <Chip
              size="small"
              color={active ? "success" : "default"}
              label={
                active ? t("agentAccess.active") : t("agentAccess.revoked")
              }
            />
          </Stack>
          <Typography variant="caption" color="text.secondary">
            {agentKey.keyPrefix}… ·{" "}
            {activeScopes.length
              ? activeScopes.join(", ")
              : t("agentAccess.noPermissions")}
          </Typography>
          <Typography variant="caption" display="block" color="text.secondary">
            {agentKey.lastUsedAt
              ? t("agentAccess.lastUsed", {
                  date: new Date(agentKey.lastUsedAt).toLocaleString(),
                })
              : t("agentAccess.notUsed")}
          </Typography>
        </Box>
        {!active && (
          <Button
            size="small"
            color="error"
            startIcon={<DeleteOutlineRounded />}
            disabled={access.actionKey === agentKey.id}
            onClick={() => access.remove(agentKey)}
          >
            {t("agentAccess.delete")}
          </Button>
        )}
        {active && (
          <Stack direction="row" spacing={1}>
            <Button
              size="small"
              startIcon={<RefreshRounded />}
              disabled={access.actionKey === agentKey.id}
              onClick={() => access.rotate(agentKey)}
            >
              {t("agentAccess.rotate")}
            </Button>
            <Button
              size="small"
              color="error"
              startIcon={<DeleteOutlineRounded />}
              disabled={access.actionKey === agentKey.id}
              onClick={() => access.revoke(agentKey)}
            >
              {t("agentAccess.revoke")}
            </Button>
          </Stack>
        )}
      </Stack>
    </Box>
  );
}

export function AgentKeyList({ access }: { access: AgentAccess }) {
  const { t } = useTranslation();
  return (
    <>
      <Divider className="merchantAgentDivider" />
      <Typography variant="subtitle1" className="merchantAgentSectionTitle">
        {t("agentAccess.yourIntegrations")}
      </Typography>
      {access.loading ? (
        <CircularProgress size={24} sx={{ mt: 2 }} />
      ) : access.keys.length === 0 ? (
        <Typography variant="body2" className="merchantAgentEmpty">
          {t("agentAccess.noIntegrations")}
        </Typography>
      ) : (
        <Stack spacing={1.5} className="merchantAgentKeyList">
          {access.keys.map((agentKey) => (
            <AgentKeyCard
              key={agentKey.id}
              access={access}
              agentKey={agentKey}
            />
          ))}
        </Stack>
      )}
    </>
  );
}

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
  const command = `npx wrhse-merchant-agent start`;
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

export function McpConnectionPanel({ access }: { access: AgentAccess }) {
  const { t } = useTranslation();
  return (
    <>
      <Divider className="merchantAgentDivider" />
      <Typography variant="subtitle1" className="merchantAgentSectionTitle">
        {t("agentAccess.mcpHeading")}
      </Typography>
      <Typography variant="body2" className="merchantAgentConnectionCopy">
        {t("agentAccess.mcpCopy")}
      </Typography>
      <Stack
        direction={{ xs: "column", sm: "row" }}
        spacing={1}
        className="merchantAgentEndpointRow"
      >
        <TextField
          fullWidth
          size="small"
          label={t("agentAccess.mcpEndpoint")}
          value={access.endpoint}
          inputProps={{ readOnly: true }}
        />
        <Button
          variant="outlined"
          startIcon={<ContentCopyRounded />}
          onClick={() => access.copy(access.endpoint)}
        >
          {t("agentAccess.copyEndpoint")}
        </Button>
      </Stack>
    </>
  );
}
