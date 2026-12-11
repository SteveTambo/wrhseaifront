import type { Dispatch, SetStateAction } from "react";
import { TextField } from "@mui/material";
import ConfirmDialog from "../../components/ConfirmDialog/ConfirmDialog";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import type { PendingAction } from "./useCustomerAgentAccess";

export default function BuyerAgentActionDialog({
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
