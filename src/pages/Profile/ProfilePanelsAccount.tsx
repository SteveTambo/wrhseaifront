import React from "react";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import { Link } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Divider,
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

export interface AccountSettingsTabProps extends ProfileFormHandlers {
  profileForm: { username: string; email: string };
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
      <form
        onSubmit={handleProfileSubmit}
        noValidate
        className="accountIdentityForm"
      >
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
        </div>
        <AccountIdentityActions
          emailChangeRequest={emailChangeRequest}
          profileAction={profileAction}
        />
      </form>

      <Divider sx={{ my: 3 }} />

      <Typography
        variant="h6"
        className="profileUndergroundHeading"
        gutterBottom
        sx={{ fontSize: "1rem" }}
      >
        {t("profile.account.changePassword")}
      </Typography>

      {passwordAction.error && (
        <Alert severity="error" sx={{ my: 2 }}>
          {passwordAction.error}
        </Alert>
      )}
      {passwordAction.success && (
        <Alert severity="success" sx={{ my: 2 }}>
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

      <Divider sx={{ my: 3 }} />

      <Typography
        variant="h6"
        className="profileUndergroundHeading"
        gutterBottom
        sx={{ fontSize: "1rem" }}
      >
        {t("profile.account.deleteHeading")}
      </Typography>
      <Typography variant="body2" sx={{ color: "text.secondary", mb: 2 }}>
        {t("profile.account.deleteBody")}
      </Typography>
      <Button
        variant="outlined"
        color="error"
        onClick={() => setDeleteOpen(true)}
      >
        {t("profile.account.deleteButton")}
      </Button>
    </Box>
  );
}
