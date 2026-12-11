import type { Dispatch, FormEventHandler, SetStateAction } from "react";
import {
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  FormControlLabel,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import CheckCircleOutlineRounded from "@mui/icons-material/CheckCircleOutlineRounded";
import ContentCopyRounded from "@mui/icons-material/ContentCopyRounded";
import DeleteOutlineRounded from "@mui/icons-material/DeleteOutlineRounded";
import MenuBookOutlinedIcon from "@mui/icons-material/MenuBookOutlined";
import RefreshRounded from "@mui/icons-material/RefreshRounded";
import ConfirmDialog from "../../components/ConfirmDialog/ConfirmDialog";
import type { BuyerAgentKey } from "../../api/buyerAgentApi";
import type { BuyerAgentScope } from "../../api/merchantAgentApi";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import type { PendingAction } from "./useCustomerAgentAccess";

const scopeOptions = [
  {
    id: "checkout:purchase",
    title: "agentAccess.scopes.checkoutPurchase.title",
    description: "agentAccess.scopes.checkoutPurchase.description",
  },
  {
    id: "wishlist:read",
    title: "agentAccess.scopes.wishlistRead.title",
    description: "agentAccess.scopes.wishlistRead.description",
  },
  {
    id: "wishlist:track",
    title: "agentAccess.scopes.wishlistTrack.title",
    description: "agentAccess.scopes.wishlistTrack.description",
  },
] as const satisfies readonly {
  id: BuyerAgentScope;
  title: string;
  description: string;
}[];

export function CustomerAgentAccessHeader() {
  const { t } = useTranslation();
  return (
    <header className="merchantDocsHeader">
      <div>
        <span className="merchantDocsEyebrow">
          {t("customerWorkspace.workspace")}
        </span>
        <h1 id="buyer-agent-access-title">
          {t("customerWorkspace.connectAgent")}
        </h1>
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

export function BuyerAgentAccessIntro() {
  const { t } = useTranslation();
  return (
    <>
      <div className="merchantAgentIntro">
        <div>
          <span className="merchantDocsEyebrow">{t("agentAccess.secure")}</span>
          <h2>{t("agentAccess.createIntegration")}</h2>
          <p>{t("customerWorkspace.agentSecurity")}</p>
        </div>
        <span className="merchantAgentIntroMark" aria-hidden="true">
          ✳
        </span>
      </div>
      <Button
        href="/account/customer/docs"
        variant="outlined"
        startIcon={<MenuBookOutlinedIcon />}
        sx={{ mt: 2 }}
      >
        {t("customerWorkspace.instructionsTitle")}
      </Button>
    </>
  );
}

function NewBuyerKeyNotice({
  newKey,
  copied,
  onCopy,
}: {
  newKey: string;
  copied: boolean;
  onCopy: (value: string) => void;
}) {
  const { t } = useTranslation();
  if (!newKey) return null;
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
          value={newKey}
          inputProps={{
            readOnly: true,
            "aria-label": t("agentAccess.newKeyField"),
          }}
        />
        <Button
          variant="contained"
          className="merchantAgentKeyCopyButton"
          startIcon={<ContentCopyRounded />}
          onClick={() => onCopy(newKey)}
        >
          {copied ? t("agentAccess.copied") : t("agentAccess.copyKey")}
        </Button>
      </Stack>
    </Box>
  );
}

export function BuyerAgentKeyForm({
  name,
  setName,
  currentPassword,
  setCurrentPassword,
  scopes,
  onToggleScope,
  saving,
  onSubmit,
  newKey,
  copied,
  onCopy,
}: {
  name: string;
  setName: Dispatch<SetStateAction<string>>;
  currentPassword: string;
  setCurrentPassword: Dispatch<SetStateAction<string>>;
  scopes: BuyerAgentScope[];
  onToggleScope: (scope: BuyerAgentScope) => void;
  saving: boolean;
  onSubmit: FormEventHandler<HTMLFormElement>;
  newKey: string;
  copied: boolean;
  onCopy: (value: string) => void;
}) {
  const { t } = useTranslation();
  return (
    <>
      <NewBuyerKeyNotice newKey={newKey} copied={copied} onCopy={onCopy} />
      <Box component="form" onSubmit={onSubmit} className="merchantAgentForm">
        <TextField
          fullWidth
          label={t("agentAccess.integrationName")}
          value={name}
          onChange={(event) => setName(event.target.value)}
          inputProps={{ maxLength: 80 }}
          required
        />
        <TextField
          fullWidth
          type="password"
          label={t("agentAccess.currentPassword")}
          autoComplete="current-password"
          value={currentPassword}
          inputProps={{ "aria-label": t("agentAccess.currentPassword") }}
          onChange={(event) => setCurrentPassword(event.target.value)}
          required
        />
        <Typography
          variant="subtitle2"
          className="merchantAgentPermissionsTitle"
        >
          {t("agentAccess.permissions")}
        </Typography>
        <Typography variant="body2" className="merchantAgentPermissionsIntro">
          {t("agentAccess.permissionsIntro")}
        </Typography>
        <div className="merchantAgentPermissionGroups">
          {scopeOptions.map((scope) => (
            <FormControlLabel
              key={scope.id}
              className="merchantAgentPermission"
              control={
                <Checkbox
                  checked={scopes.includes(scope.id)}
                  onChange={() => onToggleScope(scope.id)}
                />
              }
              label={
                <Box>
                  <Typography variant="body2" fontWeight={700}>
                    {t(scope.title)}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {t(scope.description)}
                  </Typography>
                </Box>
              }
            />
          ))}
        </div>
        <Button
          type="submit"
          variant="contained"
          className="merchantAgentCreateButton"
          disabled={
            saving || !name.trim() || !scopes.length || !currentPassword
          }
        >
          {saving ? (
            <CircularProgress size={20} color="inherit" />
          ) : (
            t("agentAccess.create")
          )}
        </Button>
      </Box>
    </>
  );
}

function BuyerAgentKeyCard({
  agentKey,
  actionKey,
  onSelectAction,
}: {
  agentKey: BuyerAgentKey;
  actionKey: string | null;
  onSelectAction: (action: PendingAction["action"]) => void;
}) {
  const { t } = useTranslation();
  const active = !agentKey.revokedAt;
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
            {agentKey.keyPrefix}… · {agentKey.scopes.join(", ")}
          </Typography>
          {agentKey.kind === "LEGACY" && (
            <Typography
              variant="caption"
              display="block"
              color="warning.main"
              role="note"
            >
              {t("customerWorkspace.legacyKeyWarning")}
            </Typography>
          )}
          <Typography variant="caption" display="block" color="text.secondary">
            {agentKey.lastUsedAt
              ? t("agentAccess.lastUsed", {
                  date: new Date(agentKey.lastUsedAt).toLocaleString(),
                })
              : t("agentAccess.notUsed")}
          </Typography>
        </Box>
        {!active ? (
          <Button
            size="small"
            color="error"
            startIcon={<DeleteOutlineRounded />}
            disabled={actionKey === agentKey.id}
            onClick={() => onSelectAction("delete")}
          >
            {t("agentAccess.delete")}
          </Button>
        ) : (
          <Stack direction="row" spacing={1}>
            <Button
              size="small"
              startIcon={<RefreshRounded />}
              disabled={actionKey === agentKey.id}
              onClick={() => onSelectAction("rotate")}
            >
              {t("agentAccess.rotate")}
            </Button>
            <Button
              size="small"
              color="error"
              startIcon={<DeleteOutlineRounded />}
              disabled={actionKey === agentKey.id}
              onClick={() => onSelectAction("revoke")}
            >
              {t("agentAccess.revoke")}
            </Button>
          </Stack>
        )}
      </Stack>
    </Box>
  );
}

export function BuyerAgentKeyList({
  keys,
  loading,
  actionKey,
  onSelectAction,
}: {
  keys: BuyerAgentKey[];
  loading: boolean;
  actionKey: string | null;
  onSelectAction: (key: BuyerAgentKey, action: PendingAction["action"]) => void;
}) {
  const { t } = useTranslation();
  if (loading) return <CircularProgress size={24} sx={{ mt: 2 }} />;
  if (!keys.length) {
    return (
      <Typography variant="body2" className="merchantAgentEmpty">
        {t("agentAccess.noIntegrations")}
      </Typography>
    );
  }
  return (
    <Stack spacing={1.5} className="merchantAgentKeyList">
      {keys.map((agentKey) => (
        <BuyerAgentKeyCard
          key={agentKey.id}
          agentKey={agentKey}
          actionKey={actionKey}
          onSelectAction={(action) => onSelectAction(agentKey, action)}
        />
      ))}
    </Stack>
  );
}

export function BuyerAgentActionDialog({
  confirmation,
  actionPassword,
  setActionPassword,
  busy,
  onConfirm,
  onClose,
}: {
  confirmation: PendingAction | null;
  actionPassword: string;
  setActionPassword: Dispatch<SetStateAction<string>>;
  busy: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const actionLabels = {
    delete: t("agentAccess.delete"),
    revoke: t("agentAccess.revoke"),
    rotate: t("agentAccess.rotate"),
  };
  const actionMessages = {
    delete: (keyName: string) =>
      t("agentAccess.confirmDelete", { name: keyName }),
    revoke: (keyName: string) =>
      t("agentAccess.confirmRevoke", { name: keyName }),
    rotate: (keyName: string) =>
      t("agentAccess.confirmRotate", { name: keyName }),
  };
  return (
    <ConfirmDialog
      open={Boolean(confirmation)}
      title={t("agentAccess.confirmTitle")}
      message={
        confirmation
          ? actionMessages[confirmation.action](confirmation.key.name)
          : undefined
      }
      confirmLabel={
        confirmation ? actionLabels[confirmation.action] : undefined
      }
      cancelLabel={t("agentAccess.cancel")}
      confirmColor="error"
      busy={busy}
      confirmDisabled={
        confirmation?.action === "rotate" && !actionPassword.trim()
      }
      onConfirm={onConfirm}
      onClose={onClose}
    >
      {confirmation?.action === "rotate" && (
        <TextField
          fullWidth
          type="password"
          label={t("agentAccess.currentPassword")}
          autoComplete="current-password"
          value={actionPassword}
          onChange={(event) => setActionPassword(event.target.value)}
          required
          sx={{ mb: 2 }}
        />
      )}
    </ConfirmDialog>
  );
}
