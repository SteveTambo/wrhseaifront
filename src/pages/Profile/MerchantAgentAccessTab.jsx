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
import RefreshRounded from "@mui/icons-material/RefreshRounded";
import DeleteOutlineRounded from "@mui/icons-material/DeleteOutlineRounded";
import useMerchantAgentAccess, { scopeOptions } from "./useMerchantAgentAccess";

/** @typedef {ReturnType<typeof useMerchantAgentAccess>} AgentAccess */

/** @param {{ access: AgentAccess }} props */
function NewAgentKeyAlert({ access }) {
  if (!access.newKey) return null;
  return (
    <Alert severity="success" sx={{ mt: 2 }}>
      <Typography fontWeight={700}>
        Copy this key now. WRHSE will not show it again.
      </Typography>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ mt: 1 }}>
        <TextField
          fullWidth
          size="small"
          value={access.newKey}
          inputProps={{ readOnly: true, "aria-label": "New WRHSE agent key" }}
        />
        <Button
          variant="outlined"
          startIcon={<ContentCopyRounded />}
          onClick={() => access.copy(access.newKey)}
        >
          {access.copied ? "Copied" : "Copy key"}
        </Button>
      </Stack>
    </Alert>
  );
}

/** @param {{ access: AgentAccess }} props */
function AgentKeyForm({ access }) {
  return (
    <Box component="form" onSubmit={access.createKey} sx={{ mt: 2 }}>
      <TextField
        fullWidth
        label="Integration name"
        value={access.name}
        onChange={(event) => access.setName(event.target.value)}
        inputProps={{ maxLength: 80 }}
        required
      />
      <Typography variant="subtitle2" sx={{ mt: 2 }}>
        Permissions
      </Typography>
      {scopeOptions.map((scope) => (
        <FormControlLabel
          key={scope.id}
          sx={{ display: "flex", alignItems: "flex-start", mt: 0.5 }}
          control={
            <Checkbox
              checked={access.scopes.includes(scope.id)}
              onChange={() => access.toggleScope(scope.id)}
              disabled={
                scope.id === "catalog:publish" &&
                !access.scopes.includes("catalog:write")
              }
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
        sx={{ mt: 1 }}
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
  return (
    <Box
      sx={{
        p: 1.5,
        border: "1px solid",
        borderColor: "divider",
        borderRadius: 2,
      }}
    >
      <Stack
        direction={{ xs: "column", sm: "row" }}
        justifyContent="space-between"
        gap={1}
      >
        <Box>
          <Stack direction="row" gap={1} alignItems="center" flexWrap="wrap">
            <Typography fontWeight={700}>{agentKey.name}</Typography>
            <Chip
              size="small"
              color={active ? "success" : "default"}
              label={active ? "Active" : "Revoked"}
            />
          </Stack>
          <Typography variant="caption" color="text.secondary">
            {agentKey.keyPrefix}… · {agentKey.scopes.join(", ")}
          </Typography>
          <Typography variant="caption" display="block" color="text.secondary">
            {agentKey.lastUsedAt
              ? `Last used ${new Date(agentKey.lastUsedAt).toLocaleString()}`
              : "Not used yet"}
          </Typography>
        </Box>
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
      <Divider sx={{ my: 3 }} />
      <Typography variant="subtitle1" fontWeight={800}>
        Your integrations
      </Typography>
      {access.loading ? (
        <CircularProgress size={24} sx={{ mt: 2 }} />
      ) : access.keys.length === 0 ? (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          No AI integrations yet.
        </Typography>
      ) : (
        <Stack spacing={1.5} sx={{ mt: 1.5 }}>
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
      <Divider sx={{ my: 3 }} />
      <Typography variant="subtitle1" fontWeight={800}>
        MCP connection
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75 }}>
        Use this server endpoint and the WRHSE agent key as a Bearer credential
        in your MCP client.
      </Typography>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ mt: 1 }}>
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
  return (
    <Box
      className="teamPanel"
      component="section"
      aria-labelledby="agent-access-title"
    >
      <Typography id="agent-access-title" variant="h6" sx={{ fontWeight: 800 }}>
        AI agent access
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75 }}>
        Connect an AI agent to manage catalog drafts through WRHSE MCP. This key
        is separate from your IVANA payment key.
      </Typography>
      <Alert severity="info" sx={{ mt: 2 }}>
        Product and event uploads start as private drafts. Give an integration
        “Publish drafts” only if you want that agent to publish listings.
      </Alert>
      {access.error && (
        <Alert severity="error" sx={{ mt: 2 }}>
          {access.error}
        </Alert>
      )}
      <NewAgentKeyAlert access={access} />
      <AgentKeyForm access={access} />
      <AgentKeyList access={access} />
      <McpConnectionPanel access={access} />
    </Box>
  );
}
