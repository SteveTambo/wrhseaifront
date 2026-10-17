import React from "react";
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
/** @param {any} props */
export function AccountSettingsTab(props) {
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
  return (
    <Box className="teamPanel accountPanel">
      <form onSubmit={handleProfileSubmit} noValidate>
        <TextField
          fullWidth
          margin="dense"
          label="Username"
          name="username"
          value={profileForm.username}
          onChange={handleProfileChange}
          required
        />
        <TextField
          fullWidth
          margin="dense"
          label="Email"
          name="email"
          type="email"
          value={profileForm.email}
          InputProps={{ readOnly: true }}
          helperText="Login codes are sent here. To change it, send us a request. We confirm with this address first, so nobody who gets into your account can move it."
        />
        <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", mt: 1.5 }}>
          <Button
            type="submit"
            variant="contained"
            disabled={profileAction.loading}
          >
            {profileAction.loading ? (
              <CircularProgress size={22} />
            ) : (
              "Save changes"
            )}
          </Button>
          <Button
            component={Link}
            to="/contact"
            state={emailChangeRequest}
            variant="outlined"
          >
            Request an email change
          </Button>
        </Box>
      </form>

      <Divider sx={{ my: 3 }} />

      <Typography
        variant="h6"
        className="profileUndergroundHeading"
        gutterBottom
        sx={{ fontSize: "1rem" }}
      >
        Change password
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

      <form onSubmit={handlePasswordSubmit} noValidate>
        <TextField
          fullWidth
          margin="normal"
          label="Current password"
          name="currentPassword"
          type="password"
          value={passwordForm.currentPassword}
          onChange={handlePasswordChange}
          required
        />
        <TextField
          fullWidth
          margin="normal"
          label="New password"
          name="password"
          type="password"
          value={passwordForm.password}
          onChange={handlePasswordChange}
          required
        />
        <TextField
          fullWidth
          margin="normal"
          label="Confirm new password"
          name="passwordConfirmation"
          type="password"
          value={passwordForm.passwordConfirmation}
          onChange={handlePasswordChange}
          required
        />
        <Button
          type="submit"
          variant="outlined"
          sx={{ mt: 2 }}
          disabled={passwordAction.loading}
        >
          {passwordAction.loading ? (
            <CircularProgress size={22} />
          ) : (
            "Update password"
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
        Delete account
      </Typography>
      <Typography variant="body2" sx={{ color: "text.secondary", mb: 2 }}>
        Permanently deletes your login, your store with its products,
        categories, orders and tickets, your saved payments key, and every
        message and record that names you, keeping only an anonymous record that
        stops repeat rewards. This can't be undone. Download any receipts or
        order details you need first.
      </Typography>
      <Button
        variant="outlined"
        color="error"
        onClick={() => setDeleteOpen(true)}
      >
        Delete my account
      </Button>
    </Box>
  );
}
