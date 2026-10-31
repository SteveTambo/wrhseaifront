import type { ReactNode } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import SharedDialog from "../SharedDialog/SharedDialog";
import "./ConfirmDialog.scss";

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  confirmColor?: string;
  busy?: boolean;
  confirmDisabled?: boolean;
  onConfirm: () => void;
  onClose: () => void;
  children?: ReactNode;
}

export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Delete",
  cancelLabel = "Cancel",
  confirmColor = "error",
  busy = false,
  confirmDisabled = false,
  onConfirm,
  onClose,
  children = null,
}: ConfirmDialogProps) {
  // Android back closes the dialog, except while `busy`.
  if (!open) return null;

  // A mid-request backdrop click or Escape shouldn't dismiss the dialog
  // while the action is still running.
  const handleClose = () => {
    if (busy) return;
    onClose();
  };

  return (
    <SharedDialog
      open={open}
      busy={busy}
      onClose={onClose}
      aria-label={title}
      slotProps={{ paper: { className: "confirmDialogPanel" } }}
    >
      <h3 className="confirmDialogTitle">{title}</h3>
      {message && <p className="confirmDialogMessage">{message}</p>}
      {children}
      <div className="confirmDialogButtons">
        <button
          type="button"
          className="confirmDialogCancelBtn"
          onClick={handleClose}
          disabled={busy}
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          className={`confirmDialogConfirmBtn confirmDialogConfirmBtn--${confirmColor}`}
          onClick={onConfirm}
          disabled={busy || confirmDisabled}
        >
          {busy ? <CircularProgress size={18} color="inherit" /> : confirmLabel}
        </button>
      </div>
    </SharedDialog>
  );
}
