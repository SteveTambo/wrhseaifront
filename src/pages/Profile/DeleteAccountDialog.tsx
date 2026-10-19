import React from "react";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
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
  const { t } = useTranslation();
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
          <h3 id="deleteAccountDialogTitle">{t("profile.delete.title")}</h3>
        </div>
        <button
          type="button"
          onClick={closeDeleteDialog}
          disabled={deleteAction.loading}
          aria-label={t("profile.delete.close")}
        >
          ×
        </button>
      </div>

      <p>{t("profile.delete.body")}</p>

      {deleteAction.error && (
        <div className="deleteAccountError" role="alert">
          {deleteAction.error}
        </div>
      )}

      <div className="deleteAccountFields">
        <label className="deleteAccountField" htmlFor="deleteAccountPassword">
          <span>{t("profile.delete.password")}</span>
          <input
            id="deleteAccountPassword"
            type="password"
            value={deletePassword}
            onChange={(e) => setDeletePassword(e.target.value)}
            autoComplete="current-password"
            placeholder={t("profile.delete.passwordPlaceholder")}
            disabled={deleteAction.loading}
          />
        </label>

        <label className="deleteAccountField" htmlFor="deleteAccountConfirm">
          <span>{t("profile.delete.confirmation")}</span>
          <input
            id="deleteAccountConfirm"
            type="text"
            value={deleteConfirmWord}
            onChange={(e) => setDeleteConfirmWord(e.target.value)}
            placeholder={t("profile.delete.confirmPlaceholder")}
            autoComplete="off"
            disabled={deleteAction.loading}
          />
        </label>
      </div>

      <div className="deleteAccountWarning">
        <DeleteOutlineRounded fontSize="small" />
        <span>{t("profile.delete.warning")}</span>
      </div>

      <div className="reportModalButtons deleteAccountModalButtons">
        <button
          type="button"
          className="reportCancelBtn"
          onClick={closeDeleteDialog}
          disabled={deleteAction.loading}
        >
          {t("profile.delete.cancel")}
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
              {t("profile.delete.deleting")}
            </span>
          ) : (
            t("profile.delete.submit")
          )}
        </button>
      </div>
    </SharedDialog>
  );
}
