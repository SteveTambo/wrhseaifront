import React from "react";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  CircularProgress,
  FormControlLabel,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import ContentCopyRounded from "@mui/icons-material/ContentCopyRounded";
import CheckCircleOutlineRounded from "@mui/icons-material/CheckCircleOutlineRounded";
import ConfirmDialog from "../../components/ConfirmDialog/ConfirmDialog";
import useMerchantAgentAccess, {
  isFreeAgentScope,
  scopeOptions,
} from "./useMerchantAgentAccess";
import {
  AgentActivity,
  AgentKeyList,
  McpConnectionPanel,
  WorkerChatPanel,
} from "./MerchantAgentAccessSections";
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
        <WorkerChatPanel />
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
