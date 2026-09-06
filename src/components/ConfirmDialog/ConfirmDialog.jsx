import React from "react";
import {
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
} from "@mui/material";
import useBackButton from "../../hooks/useBackButton";

/**
 * Shared "are you sure?" dialog for destructive actions.
 *
 * Replaces window.confirm(), which the store-setup screens used to call.
 * Three reasons that had to go: it's unstyled OS chrome in the middle of
 * an otherwise branded app, it blocks the whole JS thread while it's up,
 * and inside the Android WebView it renders as a bare "localhost:5173
 * says…" alert naming the origin — which reads as a browser warning
 * rather than as part of WRHSE.
 *
 * Shape follows the account-deletion dialog in Profile.jsx (MUI Dialog,
 * error-coloured confirm, spinner in the button while the request is in
 * flight) so the two read as the same control. Callers own the request and
 * pass `busy` — this component deliberately holds no async state of its
 * own, so a failed delete leaves the error where the caller already shows
 * its other errors, rather than in a second place inside here.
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

  // MUI hands onClose a reason; a mid-request backdrop click or Escape
  // shouldn't dismiss the dialog while the delete is still running.
  const handleClose = () => {
    if (busy) return;
    onClose();
  };

  return (
    <Dialog open={open} onClose={handleClose} fullWidth maxWidth="xs">
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>
        <DialogContentText>{message}</DialogContentText>
      </DialogContent>
      <DialogActions>
        <Button onClick={handleClose} disabled={busy}>
          {cancelLabel}
        </Button>
        <Button color={confirmColor} variant="contained" onClick={onConfirm} disabled={busy}>
          {busy ? <CircularProgress size={22} /> : confirmLabel}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default ConfirmDialog;
