// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import React from "react";
import CircularProgress from "@mui/material/CircularProgress";
import SharedDialog from "../SharedDialog/SharedDialog";
import "./ConfirmDialog.scss";

const ConfirmDialog = ({
  open,
  title,
  message,
  confirmLabel = "Delete",
  cancelLabel = "Cancel",
  confirmColor = "error",
  busy = false,
  onConfirm,
  onClose,
}) => {
  // Android's back gesture dismisses the dialog rather than navigating off
  // the page underneath it — same reasoning as ReportModal. Ignored while
  // `busy`, so back can't close the dialog out from under a live request.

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
          disabled={busy}
        >
          {busy ? <CircularProgress size={18} color="inherit" /> : confirmLabel}
        </button>
      </div>
    </SharedDialog>
  );
};

export default ConfirmDialog;
