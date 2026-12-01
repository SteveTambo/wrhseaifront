import React, { useEffect, useState } from "react";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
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
import ExpandMoreRounded from "@mui/icons-material/ExpandMoreRounded";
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
import {
  AGENT_LIST_PAGE_SIZE,
  useAgentListPage,
} from "./MerchantAgentPagination";
import ListPager from "../StoreSetup/ListPager";

type AgentAccess = ReturnType<typeof useMerchantAgentAccess>;

export function AgentActivity({ access }: { access: AgentAccess }) {
  const { t } = useTranslation();
  const page = useAgentListPage(access.actions);
  return (
    <>
      <Divider className="merchantAgentDivider" />
      <Typography variant="subtitle1" className="merchantAgentSectionTitle">
        {t("agentAccess.recentActions")}
      </Typography>
      {access.actions.length ? (
        <Stack spacing={1} className="merchantAgentKeyList">
          {page.visibleItems.map((action) => (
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
          {page.pageCount > 1 && (
            <ListPager
              page={page.page}
              pageSize={AGENT_LIST_PAGE_SIZE}
              totalCount={access.actions.length}
              noun="write request"
              ariaLabel={t("agentAccess.recentActions")}
              onChange={page.setPage}
              scrollOnChange={false}
              className="merchantAgentPagination"
            />
          )}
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
  const page = useAgentListPage(access.keys);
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
          {page.visibleItems.map((agentKey) => (
            <AgentKeyCard
              key={agentKey.id}
              access={access}
              agentKey={agentKey}
            />
          ))}
          {page.pageCount > 1 && (
            <ListPager
              page={page.page}
              pageSize={AGENT_LIST_PAGE_SIZE}
              totalCount={access.keys.length}
              noun="integration"
              ariaLabel={t("agentAccess.yourIntegrations")}
              onChange={page.setPage}
              scrollOnChange={false}
              className="merchantAgentPagination"
            />
          )}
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

function McpRuntimeGuide({
  access,
  title,
  description,
  snippet,
  href,
}: {
  access: AgentAccess;
  title: string;
  description: string;
  snippet: string;
  href: string;
}) {
  const { t } = useTranslation();
  return (
    <Accordion className="merchantAgentDocsAccordion">
      <AccordionSummary expandIcon={<ExpandMoreRounded />}>
        <Typography className="merchantAgentDocsTitle">{title}</Typography>
      </AccordionSummary>
      <AccordionDetails>
        <Typography variant="body2" className="merchantAgentConnectionCopy">
          {description}
        </Typography>
        <pre className="merchantAgentCode">
          <code>{snippet}</code>
        </pre>
        <Stack direction="row" spacing={1} flexWrap="wrap">
          <Button
            size="small"
            variant="outlined"
            startIcon={<ContentCopyRounded />}
            onClick={() => access.copy(snippet)}
          >
            {access.copied
              ? t("agentAccess.copied")
              : t("agentAccess.mcpSetupCopy")}
          </Button>
          <Button
            size="small"
            href={href}
            target="_blank"
            rel="noopener noreferrer"
          >
            {t("agentAccess.mcpSetupOfficialDocs")}
          </Button>
        </Stack>
      </AccordionDetails>
    </Accordion>
  );
}

export function McpConnectionPanel({ access }: { access: AgentAccess }) {
  const { t } = useTranslation();
  const snippets = {
    codex: `[mcp_servers.wrhse]\nurl = "${access.endpoint}"\nbearer_token_env_var = "WRHSE_MCP_AUTH_TOKEN"`,
    claude: `claude mcp add --transport http --scope user wrhse "${access.endpoint}" --header "Authorization: Bearer $env:WRHSE_MCP_AUTH_TOKEN"`,
    copilot: "copilot mcp",
    worker: `$env:WRHSE_API_URL = "${String(config.apiUrl || "").replace(/\/api\/?$/, "")}"\n$env:WRHSE_AGENT_KEY = "<your WRHSE agent key>"\n$env:WRHSE_MCP_AUTH_TOKEN = $env:WRHSE_AGENT_KEY\n$env:WRHSE_AGENT_RUNTIME = "codex" # codex, claude-code, or copilot-cli\nnpx wrhse-merchant-agent start`,
  };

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
      <Accordion className="merchantAgentDocsAccordion">
        <AccordionSummary expandIcon={<ExpandMoreRounded />}>
          <Typography className="merchantAgentDocsTitle">
            {t("agentAccess.mcpSetupHeading")}
          </Typography>
        </AccordionSummary>
        <AccordionDetails>
          <Typography variant="body2" className="merchantAgentConnectionCopy">
            {t("agentAccess.mcpSetupIntro")}
          </Typography>
          <Alert severity="info" className="merchantAgentAlert">
            {t("agentAccess.mcpSetupAccess")}
          </Alert>
          <Typography
            variant="subtitle2"
            className="merchantAgentDocsSubheading"
          >
            {t("agentAccess.mcpSetupWorkerTitle")}
          </Typography>
          <Typography variant="body2" className="merchantAgentConnectionCopy">
            {t("agentAccess.mcpSetupWorkerCopy")}
          </Typography>
          <pre className="merchantAgentCode">
            <code>{snippets.worker}</code>
          </pre>
          <Button
            size="small"
            variant="outlined"
            startIcon={<ContentCopyRounded />}
            onClick={() => access.copy(snippets.worker)}
          >
            {access.copied
              ? t("agentAccess.copied")
              : t("agentAccess.mcpSetupCopy")}
          </Button>
          <Typography
            variant="subtitle2"
            className="merchantAgentDocsSubheading"
          >
            {t("agentAccess.mcpSetupRuntimeTitle")}
          </Typography>
          <McpRuntimeGuide
            access={access}
            title={t("agentAccess.mcpSetupCodexTitle")}
            description={t("agentAccess.mcpSetupCodexCopy")}
            snippet={snippets.codex}
            href="https://developers.openai.com/codex/mcp"
          />
          <McpRuntimeGuide
            access={access}
            title={t("agentAccess.mcpSetupClaudeTitle")}
            description={t("agentAccess.mcpSetupClaudeCopy")}
            snippet={snippets.claude}
            href="https://code.claude.com/docs/en/mcp"
          />
          <McpRuntimeGuide
            access={access}
            title={t("agentAccess.mcpSetupCopilotTitle")}
            description={t("agentAccess.mcpSetupCopilotCopy")}
            snippet={snippets.copilot}
            href="https://docs.github.com/en/copilot/reference/copilot-cli-reference/cli-command-reference#using-copilot-mcp"
          />
          <Alert severity="warning" className="merchantAgentAlert">
            {t("agentAccess.mcpSetupSecurity")}
          </Alert>
        </AccordionDetails>
      </Accordion>
    </>
  );
}
