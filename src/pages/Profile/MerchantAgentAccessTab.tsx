import React from "react";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Divider,
  FormControlLabel,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import ContentCopyRounded from "@mui/icons-material/ContentCopyRounded";
import CheckCircleOutlineRounded from "@mui/icons-material/CheckCircleOutlineRounded";
import RefreshRounded from "@mui/icons-material/RefreshRounded";
import DeleteOutlineRounded from "@mui/icons-material/DeleteOutlineRounded";
import ConfirmDialog from "../../components/ConfirmDialog/ConfirmDialog";
import useMerchantAgentAccess, {
  isFreeAgentScope,
  scopeOptions,
} from "./useMerchantAgentAccess";
import "../StoreSetup/MerchantDocs.scss";
import "./MerchantAgentAccess.scss";

type AgentAccess = ReturnType<typeof useMerchantAgentAccess>;

function NewAgentKeyAlert({ access }: { access: AgentAccess }) {
  const { t } = useTranslation();
  if (!access.newKey) return null;
  return (
    <Box
      className="merchantAgentNewKey"
      role="status"
      aria-label={t("agentAccess.newKeyLabel")}
    >
      <div className="merchantAgentNewKeyHeader">
        <CheckCircleOutlineRounded aria-hidden="true" />
        <div>
          <Typography className="merchantAgentNewKeyEyebrow">
            {t("agentAccess.keyCreated")}
          </Typography>
          <Typography className="merchantAgentNewKeyTitle">
            {t("agentAccess.saveKey")}
          </Typography>
          <Typography className="merchantAgentNewKeyCopy">
            {t("agentAccess.saveKeyCopy")}
          </Typography>
        </div>
      </div>
      <Stack
        direction={{ xs: "column", sm: "row" }}
        spacing={1}
        className="merchantAgentKeyCopy merchantAgentNewKeyActions"
      >
        <TextField
          fullWidth
          size="small"
          value={access.newKey}
          inputProps={{
            readOnly: true,
            "aria-label": t("agentAccess.newKeyField"),
          }}
        />
        <Button
          variant="contained"
          className="merchantAgentKeyCopyButton"
          startIcon={<ContentCopyRounded />}
          onClick={() => access.copy(access.newKey)}
        >
          {access.copied ? t("agentAccess.copied") : t("agentAccess.copyKey")}
        </Button>
      </Stack>
    </Box>
  );
}

function AgentKeyForm({ access }: { access: AgentAccess }) {
  const { t } = useTranslation();
  const isPro = access.subscription?.tier === "PRO";
  const visibleScopes = scopeOptions.filter(
    (scope) => isPro || isFreeAgentScope(scope.id),
  );
  return (
    <Box
      component="form"
      onSubmit={access.createKey}
      className="merchantAgentForm"
    >
      <TextField
        fullWidth
        label={t("agentAccess.integrationName")}
        className="merchantAgentName"
        value={access.name}
        onChange={(event) => access.setName(event.target.value)}
        inputProps={{ maxLength: 80 }}
        required
      />
      <TextField
        fullWidth
        type="password"
        label={t("agentAccess.currentPassword")}
        autoComplete="current-password"
        value={access.currentPassword}
        inputProps={{ "aria-label": t("agentAccess.currentPassword") }}
        onChange={(event) => access.setCurrentPassword(event.target.value)}
        required
      />
      <Typography variant="subtitle2" className="merchantAgentPermissionsTitle">
        {t("agentAccess.permissions")}
      </Typography>
      {visibleScopes.map((scope) => (
        <FormControlLabel
          key={scope.id}
          className="merchantAgentPermission"
          control={
            <Checkbox
              checked={access.scopes.includes(scope.id)}
              onChange={() => access.toggleScope(scope.id)}
            />
          }
          label={
            <Box>
              <Typography variant="body2" fontWeight={700}>
                {scope.title}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {scope.description}
              </Typography>
            </Box>
          }
        />
      ))}
      <Button
        type="submit"
        variant="contained"
        className="merchantAgentCreateButton"
        disabled={
          access.saving ||
          !access.name.trim() ||
          !access.scopes.length ||
          !access.currentPassword
        }
      >
        {access.saving ? (
          <CircularProgress size={20} color="inherit" />
        ) : (
          t("agentAccess.create")
        )}
      </Button>
    </Box>
  );
}

function AgentActivity({ access }: { access: AgentAccess }) {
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

function AgentKeyList({ access }: { access: AgentAccess }) {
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

function McpConnectionPanel({ access }: { access: AgentAccess }) {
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

export default function MerchantAgentAccessTab() {
  const { t } = useTranslation();
  const access = useMerchantAgentAccess();
  const isPro = access.subscription?.tier === "PRO";
  return (
    <main
      className="merchantDocs merchantAgentPage"
      aria-labelledby="agent-access-title"
    >
      <header className="merchantDocsHeader">
        <div>
          <span className="merchantDocsEyebrow">
            {t("agentAccess.workspace")}
          </span>
          <h1 id="agent-access-title">{t("agentAccess.title")}</h1>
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
            {!isPro && (
              <Button
                href="/account/profile?tab=subscriptions"
                variant="contained"
                className="merchantAgentPageButton"
              >
                {t("agentAccess.subscribePro")}
              </Button>
            )}
          </Stack>
          <p>{t("agentAccess.lead")}</p>
        </div>
        <div className="merchantDocsHeaderArt" aria-hidden="true">
          <span className="merchantDocsHeaderPlanet" />
          <span className="merchantDocsHeaderOrbit" />
          <span className="merchantDocsHeaderSpark merchantDocsHeaderSpark--one">
            ✦
          </span>
          <span className="merchantDocsHeaderSpark merchantDocsHeaderSpark--two">
            ✦
          </span>
          <span className="merchantDocsHeaderMark">W</span>
        </div>
      </header>
      <section
        className="merchantAgentSetup"
        aria-label={t("agentAccess.setupLabel")}
      >
        <div className="merchantAgentIntro">
          <div>
            <span className="merchantDocsEyebrow">
              {t("agentAccess.secure")}
            </span>
            <h2>{t("agentAccess.createIntegration")}</h2>
            <p>{t("agentAccess.createIntro")}</p>
          </div>
          <span className="merchantAgentIntroMark" aria-hidden="true">
            ✳
          </span>
        </div>
        <div className="merchantDocsNote merchantAgentDraftNote">
          <span aria-hidden="true">i</span>
          <p>
            {isPro
              ? t("agentAccess.draftNotePro")
              : t("agentAccess.draftNoteFree")}
          </p>
        </div>
        <Alert severity="warning" className="merchantAgentAlert">
          {t("agentAccess.untrustedContentWarning")}
        </Alert>
        <Alert severity="info" className="merchantAgentAlert">
          {t("agentAccess.writeBudgetNotice")}
        </Alert>
        {access.error && (
          <Alert severity="error" className="merchantAgentAlert">
            {access.error}
          </Alert>
        )}
        <NewAgentKeyAlert access={access} />
        <AgentKeyForm access={access} />
        <AgentKeyList access={access} />
        <AgentActivity access={access} />
        <McpConnectionPanel access={access} />
      </section>
      <ConfirmDialog
        open={Boolean(access.confirmation)}
        title={t("agentAccess.confirmTitle")}
        message={access.confirmation?.message}
        confirmLabel={access.confirmation?.label}
        cancelLabel={t("agentAccess.cancel")}
        confirmColor="error"
        busy={Boolean(access.actionKey)}
        confirmDisabled={
          Boolean(access.confirmation?.requiresPassword) &&
          !access.actionPassword.trim()
        }
        onConfirm={access.runConfirmedAction}
        onClose={access.cancelConfirmation}
      >
        {access.confirmation?.requiresPassword && (
          <TextField
            fullWidth
            type="password"
            label={t("agentAccess.currentPassword")}
            autoComplete="current-password"
            value={access.actionPassword}
            inputProps={{ "aria-label": t("agentAccess.currentPassword") }}
            onChange={(event) => access.setActionPassword(event.target.value)}
            required
            sx={{ mb: 2 }}
          />
        )}
      </ConfirmDialog>
    </main>
  );
}
