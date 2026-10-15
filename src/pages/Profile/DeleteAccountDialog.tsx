import React from "react";
import DeleteOutlineRounded from "@mui/icons-material/DeleteOutlineRounded";
import CircularProgress from "@mui/material/CircularProgress";
import SharedDialog from "../../components/SharedDialog/SharedDialog";

interface DeleteAccountDialogProps {
  deleteOpen: boolean;
  closeDeleteDialog: () => void;
  deleteAction: { loading: boolean; error: string | null };
  deletePassword: string;
  setDeletePassword: (value: string) => void;
  deleteConfirmWord: string;
  setDeleteConfirmWord: (value: string) => void;
  canConfirmDelete: boolean;
  handleDeleteAccount: () => void;
}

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
}: DeleteAccountDialogProps) {
  return (
    <SharedDialog
      open={deleteOpen}
      busy={deleteAction.loading}
      onClose={closeDeleteDialog}
      aria-labelledby="deleteAccountDialogTitle"
      slotProps={{ paper: { className: "reportModal deleteAccountModal" } }}
    >
      <div className="reportModalHeader">
        <div className="reportModalTitle">
          <span className="reportModalIcon deleteAccountModalIcon">
            <DeleteOutlineRounded fontSize="small" />
          </span>
          <h3 id="deleteAccountDialogTitle">Delete your account?</h3>
        </div>
        <button
          type="button"
          onClick={closeDeleteDialog}
          disabled={deleteAction.loading}
          aria-label="Close"
        >
          ×
        </button>
      </div>

      <p>
        This permanently removes your account, your store with its products,
        orders and tickets, and your payments key. Only an anonymous record that
        stops repeat rewards is kept. This action cannot be undone.
      </p>

      {deleteAction.error && (
        <div className="deleteAccountError" role="alert">
          {deleteAction.error}
        </div>
      )}

      <div className="deleteAccountFields">
        <label className="deleteAccountField" htmlFor="deleteAccountPassword">
          <span>Password</span>
          <input
            id="deleteAccountPassword"
            type="password"
            value={deletePassword}
            onChange={(e) => setDeletePassword(e.target.value)}
            autoComplete="current-password"
            placeholder="Enter your password"
            disabled={deleteAction.loading}
          />
        </label>

        <label className="deleteAccountField" htmlFor="deleteAccountConfirm">
          <span>Confirmation</span>
          <input
            id="deleteAccountConfirm"
            type="text"
            value={deleteConfirmWord}
            onChange={(e) => setDeleteConfirmWord(e.target.value)}
            placeholder="Type DELETE to confirm"
            autoComplete="off"
            disabled={deleteAction.loading}
          />
        </label>
      </div>

      <div className="deleteAccountWarning">
        <DeleteOutlineRounded fontSize="small" />
        <span>
          All store and account data linked to this profile will be removed.
        </span>
      </div>

      <div className="reportModalButtons deleteAccountModalButtons">
        <button
          type="button"
          className="reportCancelBtn"
          onClick={closeDeleteDialog}
          disabled={deleteAction.loading}
        >
          Cancel
        </button>
        <button
          type="button"
          className="reportSubmitBtn deleteAccountSubmitBtn"
          onClick={handleDeleteAccount}
          disabled={!canConfirmDelete || deleteAction.loading}
        >
          {deleteAction.loading ? (
            <span className="deleteAccountLoading">
              <CircularProgress size={16} color="inherit" />
              Deleting...
            </span>
          ) : (
            "Delete account"
          )}
        </button>
      </div>
    </SharedDialog>
  );
}
