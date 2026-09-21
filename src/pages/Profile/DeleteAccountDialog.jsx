import React from "react";
import {
  Button,
  TextField,
  Alert,
  CircularProgress,
  DialogTitle,
  DialogContent,
  DialogContentText,
  DialogActions,
} from "@mui/material";
import SharedDialog from "../../components/SharedDialog/SharedDialog";
export default function DeleteAccountDialog({
  deleteOpen,
  closeDeleteDialog,
  deleteAction,
  deletePassword,
  setDeletePassword,
  deleteConfirmWord,
  setDeleteConfirmWord,
  canConfirmDelete,
  handleDeleteAccount,
}) {
  return (
    <SharedDialog
      open={deleteOpen}
      busy={deleteAction.loading}
      onClose={closeDeleteDialog}
      fullWidth
      maxWidth="xs"
      PaperProps={{ className: "accountDialog" }}
    >
      <DialogTitle>Delete your account?</DialogTitle>
      <DialogContent>
        <DialogContentText sx={{ mb: 2 }}>
          This removes your account, your store profile and your payments key
          for good. There's no way to restore any of it.
        </DialogContentText>

        {deleteAction.error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {deleteAction.error}
          </Alert>
        )}

        <TextField
          fullWidth
          margin="dense"
          label="Your password"
          type="password"
          value={deletePassword}
          onChange={(e) => setDeletePassword(e.target.value)}
          autoComplete="current-password"
        />
        <TextField
          fullWidth
          margin="dense"
          label={`Type ${"DELETE"} to confirm`}
          value={deleteConfirmWord}
          onChange={(e) => setDeleteConfirmWord(e.target.value)}
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={closeDeleteDialog} disabled={deleteAction.loading}>
          Cancel
        </Button>
        <Button
          color="error"
          variant="contained"
          onClick={handleDeleteAccount}
          disabled={!canConfirmDelete || deleteAction.loading}
        >
          {deleteAction.loading ? (
            <CircularProgress size={22} />
          ) : (
            "Delete account"
          )}
        </Button>
      </DialogActions>
    </SharedDialog>
  );
}
