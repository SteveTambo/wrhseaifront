import React from "react";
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
import useMerchantAgentAccess, {
  isFreeAgentScope,
  scopeOptions,
} from "./useMerchantAgentAccess";
import "../StoreSetup/MerchantDocs.scss";
import "./MerchantAgentAccess.scss";

/** @typedef {ReturnType<typeof useMerchantAgentAccess>} AgentAccess */

/** @param {{ access: AgentAccess }} props */
function NewAgentKeyAlert({ access }) {
  if (!access.newKey) return null;
  return (
    <Box
      className="merchantAgentNewKey"
      role="status"
      aria-label="New agent key created"
    >
      <div className="merchantAgentNewKeyHeader">
        <CheckCircleOutlineRounded aria-hidden="true" />
        <div>
          <Typography className="merchantAgentNewKeyEyebrow">
            KEY CREATED
          </Typography>
          <Typography className="merchantAgentNewKeyTitle">
            Save your WRHSE key
          </Typography>
          <Typography className="merchantAgentNewKeyCopy">
            Copy this key now. WRHSE will not show it again.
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
          inputProps={{ readOnly: true, "aria-label": "New WRHSE agent key" }}
        />
        <Button
          variant="contained"
          className="merchantAgentKeyCopyButton"
          startIcon={<ContentCopyRounded />}
          onClick={() => access.copy(access.newKey)}
        >
          {access.copied ? "Copied" : "Copy key"}
        </Button>
      </Stack>
    </Box>
  );
}

/** @param {{ access: AgentAccess }} props */
function AgentKeyForm({ access }) {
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
        label="Integration name"
        className="merchantAgentName"
        value={access.name}
        onChange={(event) => access.setName(event.target.value)}
        inputProps={{ maxLength: 80 }}
        required
      />
      <Typography variant="subtitle2" className="merchantAgentPermissionsTitle">
        Permissions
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
        disabled={access.saving || !access.name.trim() || !access.scopes.length}
      >
        {access.saving ? (
          <CircularProgress size={20} color="inherit" />
        ) : (
          "Create agent key"
        )}
      </Button>
    </Box>
  );
}

/** @param {{ access: AgentAccess, agentKey: AgentAccess["keys"][number] }} props */
function AgentKeyCard({ access, agentKey }) {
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
              label={active ? "Active" : "Revoked"}
            />
          </Stack>
          <Typography variant="caption" color="text.secondary">
            {agentKey.keyPrefix}… ·{" "}
            {activeScopes.length
              ? activeScopes.join(", ")
              : "No permissions active on this plan"}
          </Typography>
          <Typography variant="caption" display="block" color="text.secondary">
            {agentKey.lastUsedAt
              ? `Last used ${new Date(agentKey.lastUsedAt).toLocaleString()}`
              : "Not used yet"}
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
            Delete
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
              Rotate
            </Button>
            <Button
              size="small"
              color="error"
              startIcon={<DeleteOutlineRounded />}
              disabled={access.actionKey === agentKey.id}
              onClick={() => access.revoke(agentKey)}
            >
              Revoke
            </Button>
          </Stack>
        )}
      </Stack>
    </Box>
  );
}

/** @param {{ access: AgentAccess }} props */
function AgentKeyList({ access }) {
  return (
    <>
      <Divider className="merchantAgentDivider" />
      <Typography variant="subtitle1" className="merchantAgentSectionTitle">
        Your integrations
      </Typography>
      {access.loading ? (
        <CircularProgress size={24} sx={{ mt: 2 }} />
      ) : access.keys.length === 0 ? (
        <Typography variant="body2" className="merchantAgentEmpty">
          No AI integrations yet.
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

/** @param {{ access: AgentAccess }} props */
function McpConnectionPanel({ access }) {
  return (
    <>
      <Divider className="merchantAgentDivider" />
      <Typography variant="subtitle1" className="merchantAgentSectionTitle">
        MCP connection
      </Typography>
      <Typography variant="body2" className="merchantAgentConnectionCopy">
        Use this server endpoint and the WRHSE agent key as a Bearer credential
        in your MCP client.
      </Typography>
      <Stack
        direction={{ xs: "column", sm: "row" }}
        spacing={1}
        className="merchantAgentEndpointRow"
      >
        <TextField
          fullWidth
          size="small"
          label="MCP endpoint"
          value={access.endpoint}
          inputProps={{ readOnly: true }}
        />
        <Button
          variant="outlined"
          startIcon={<ContentCopyRounded />}
          onClick={() => access.copy(access.endpoint)}
        >
          Copy endpoint
        </Button>
      </Stack>
    </>
  );
}

export default function MerchantAgentAccessTab() {
  const access = useMerchantAgentAccess();
  const isPro = access.subscription?.tier === "PRO";
  return (
    <main
      className="merchantDocs merchantAgentPage"
      aria-labelledby="agent-access-title"
    >
      <header className="merchantDocsHeader">
        <div>
          <span className="merchantDocsEyebrow">MERCHANT WORKSPACE</span>
          <h1 id="agent-access-title">AI agents</h1>
          <span
            className={`agentTierBadge ${isPro ? "agentTierBadge--pro" : ""}`}
            aria-label={`Subscription tier: ${isPro ? "Pro" : "Free"}`}
          >
            {isPro ? "Pro" : "Free"} plan
          </span>
          <p>
            Connect your tools and manage your catalog with a trusted agent.
          </p>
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
      <section className="merchantAgentSetup" aria-label="Agent setup">
        <div className="merchantAgentIntro">
          <div>
            <span className="merchantDocsEyebrow">SECURE CONNECTION</span>
            <h2>Create an integration</h2>
            <p>
              Create a key for an AI agent or integration. It is separate from
              your IVANA payment key.
            </p>
          </div>
          <span className="merchantAgentIntroMark" aria-hidden="true">
            ✳
          </span>
        </div>
        <div className="merchantDocsNote merchantAgentDraftNote">
          <span aria-hidden="true">i</span>
          <p>
            {isPro
              ? "Product and event uploads start as private drafts. Grant “Publish drafts” to let an agent make them visible."
              : "Product and event uploads start as private drafts."}
          </p>
        </div>
        {access.error && (
          <Alert severity="error" className="merchantAgentAlert">
            {access.error}
          </Alert>
        )}
        <NewAgentKeyAlert access={access} />
        <AgentKeyForm access={access} />
        <AgentKeyList access={access} />
        <McpConnectionPanel access={access} />
      </section>
    </main>
  );
}
