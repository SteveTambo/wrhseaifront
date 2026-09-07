import React from "react";
import CircularProgress from "@mui/material/CircularProgress";
import useBackButton from "../../hooks/useBackButton";
import "./ConfirmDialog.scss";

/**
 * Shared "are you sure?" dialog for destructive/consequential actions.
 *
 * Custom-styled to match ReportModal (overlay + rounded panel, pill
 * buttons, the app's own black/red palette) rather than a bare MUI
 * <Dialog> — the previous version used MUI's Dialog/Button/
 * CircularProgress with none of their defaults overridden, which read
 * as a plain, unstyled Material popup dropped into an otherwise fully
 * custom UI (Roboto, default blue, ALL-CAPS buttons, generic spacing).
 * Every screen that shows a confirm dialog — Orders, Tickets, product/
 * category deletes — inherits this fix automatically, since they all
 * share this one component.
 *
 * Callers own the request and pass `busy` — this component deliberately
 * holds no async state of its own, so a failed action leaves the error
 * where the caller already shows its other errors, rather than in a
 * second place inside here.
 */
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
  useBackButton(open && !busy, onClose);

  if (!open) return null;

  // A mid-request backdrop click or Escape shouldn't dismiss the dialog
  // while the action is still running.
  const handleClose = () => {
    if (busy) return;
    onClose();
  };

  return (
    <div className="confirmDialogOverlay" onClick={handleClose}>
      <div
        className="confirmDialogPanel"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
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
      </div>
    </div>
  );
};

export default ConfirmDialog;
