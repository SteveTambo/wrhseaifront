import React from "react";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import { Link } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  TextField,
  Typography,
} from "@mui/material";
import type { AsyncActionState } from "../../hooks/useAsyncAction";
import type {
  ProfileFormHandlers,
  buildEmailChangeRequest,
} from "./profileFormHandlers";

interface AccountIdentityActionsProps {
  emailChangeRequest: ReturnType<typeof buildEmailChangeRequest>;
  profileAction: Pick<AsyncActionState<string>, "loading">;
}

function AccountIdentityActions({
  emailChangeRequest,
  profileAction,
}: AccountIdentityActionsProps) {
  const { t } = useTranslation();
  return (
    <Box
      className="accountIdentityActions"
      sx={{ display: "flex", gap: 1, flexWrap: "wrap", mt: 1.5 }}
    >
      <Button
        type="submit"
        variant="contained"
        disabled={profileAction.loading}
      >
        {profileAction.loading ? (
          <CircularProgress size={22} />
        ) : (
          t("profile.account.save")
        )}
      </Button>
      <Button
        component={Link}
        to="/contact"
        state={emailChangeRequest}
        variant="outlined"
      >
        {t("profile.account.requestEmailChange")}
      </Button>
    </Box>
  );
}

function AccountTypeField({
  accountMode,
}: {
  accountMode?: "CONSUMER" | "BUSINESS" | null;
}) {
  const { t } = useTranslation();
  const value =
    accountMode === "BUSINESS"
      ? t("profile.account.businessAccount")
      : accountMode === "CONSUMER"
        ? t("profile.account.consumerAccount")
        : t("profile.account.accountTypeUnset");

  return (
    <TextField
      fullWidth
      margin="dense"
      label={t("profile.account.accountType")}
      value={value}
      InputProps={{ readOnly: true }}
      helperText={t("profile.account.accountTypeHelp")}
    />
  );
}

export interface AccountSettingsTabProps extends ProfileFormHandlers {
  profileForm: { username: string; email: string };
  accountMode?: "CONSUMER" | "BUSINESS" | null;
  emailChangeRequest: ReturnType<typeof buildEmailChangeRequest>;
  profileAction: AsyncActionState<string>;
  passwordAction: AsyncActionState<string>;
  passwordForm: {
    currentPassword: string;
    password: string;
    passwordConfirmation: string;
  };
  setDeleteOpen: (open: boolean) => void;
}

export function AccountSettingsTab(props: AccountSettingsTabProps) {
  const {
    profileForm,
    accountMode,
    handleProfileSubmit,
    handleProfileChange,
    emailChangeRequest,
    profileAction,
    passwordAction,
    passwordForm,
    handlePasswordSubmit,
    handlePasswordChange,
    setDeleteOpen,
  } = props;
  const { t } = useTranslation();
  return (
    <Box className="teamPanel accountPanel">
      <form onSubmit={handleProfileSubmit} noValidate>
        <div className="accountIdentityFields">
          <TextField
            fullWidth
            margin="dense"
            label={t("profile.account.username")}
            name="username"
            value={profileForm.username}
            onChange={handleProfileChange}
            required
          />
          <TextField
            fullWidth
            margin="dense"
            label={t("profile.account.email")}
            name="email"
            type="email"
            value={profileForm.email}
            InputProps={{ readOnly: true }}
            helperText={t("profile.account.emailHelp")}
          />
          <AccountTypeField accountMode={accountMode} />
        </div>
        <AccountIdentityActions
          emailChangeRequest={emailChangeRequest}
          profileAction={profileAction}
        />
      </form>

      <section className="accountSection" aria-labelledby="account-password">
        <Typography
          variant="h3"
          id="account-password"
          className="accountSectionTitle"
        >
          {t("profile.account.changePassword")}
        </Typography>

        {passwordAction.error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {passwordAction.error}
          </Alert>
        )}
        {passwordAction.success && (
          <Alert severity="success" sx={{ mb: 2 }}>
            {passwordAction.success}
          </Alert>
        )}

        <form
          onSubmit={handlePasswordSubmit}
          noValidate
          className="accountPasswordForm"
        >
          <div className="accountPasswordFields">
            <TextField
              fullWidth
              margin="normal"
              label={t("profile.account.currentPassword")}
              name="currentPassword"
              type="password"
              value={passwordForm.currentPassword}
              onChange={handlePasswordChange}
              required
            />
            <TextField
              fullWidth
              margin="normal"
              label={t("profile.account.newPassword")}
              name="password"
              type="password"
              value={passwordForm.password}
              onChange={handlePasswordChange}
              required
            />
            <TextField
              fullWidth
              margin="normal"
              label={t("profile.account.confirmPassword")}
              name="passwordConfirmation"
              type="password"
              value={passwordForm.passwordConfirmation}
              onChange={handlePasswordChange}
              required
            />
          </div>
          <Button
            type="submit"
            variant="outlined"
            sx={{ mt: 2 }}
            disabled={passwordAction.loading}
          >
            {passwordAction.loading ? (
              <CircularProgress size={22} />
            ) : (
              t("profile.account.updatePassword")
            )}
          </Button>
        </form>
      </section>

      <section
        className="accountSection accountDanger"
        aria-labelledby="account-delete"
      >
        <div className="accountDangerCopy">
          <Typography
            variant="h3"
            id="account-delete"
            className="accountSectionTitle"
          >
            {t("profile.account.deleteHeading")}
          </Typography>
          <Typography variant="body2" className="accountDangerBody">
            {t("profile.account.deleteBody")}
          </Typography>
        </div>
        <Button
          variant="outlined"
          color="error"
          onClick={() => setDeleteOpen(true)}
        >
          {t("profile.account.deleteButton")}
        </Button>
      </section>
    </Box>
  );
}
