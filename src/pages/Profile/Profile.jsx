import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import {
  Box,
  Button,
  TextField,
  Typography,
  Alert,
  CircularProgress,
  Divider,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogContentText,
  DialogActions,
} from "@mui/material";
import {
  fetchAccount,
  updateAccount,
  requestEmailChange,
  confirmEmailChange,
  changePassword,
  deleteAccount,
} from "../../api/accountApi";
import { setCredentials, logout } from "../../redux/authSlice";
import "../Signup/Signup.scss";

// Typing the word is deliberate friction. This action destroys the
// merchant's storefront along with the login, and a dialog whose only
// control is a red button is one mis-tap away from doing that.
const DELETE_CONFIRMATION_WORD = "DELETE";

// General account settings — username/email and password. Distinct from
// AccountPayments, which is only about the ivanaservertenant tenant
// payments API key.
const Profile = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const currentUser = useSelector((state) => state.auth.user);

  const [profileForm, setProfileForm] = useState({ username: "", email: "" });
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState(null);
  const [profileSuccess, setProfileSuccess] = useState(null);

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    password: "",
    passwordConfirmation: "",
  });
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordError, setPasswordError] = useState(null);
  const [passwordSuccess, setPasswordSuccess] = useState(null);

  // Changing the email is two-step (the API sends a code to the new
  // address), so it lives in its own dialog rather than the profile form.
  const [emailOpen, setEmailOpen] = useState(false);
  const [emailStep, setEmailStep] = useState("request"); // "request" | "confirm"
  const [newEmail, setNewEmail] = useState("");
  const [emailPassword, setEmailPassword] = useState("");
  const [emailCode, setEmailCode] = useState("");
  const [emailLoading, setEmailLoading] = useState(false);
  const [emailError, setEmailError] = useState(null);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteConfirmWord, setDeleteConfirmWord] = useState("");
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState(null);

  // Seed the form from the freshest copy of the account rather than
  // whatever's cached in redux from login time — the user may have
  // updated their profile from another session/device since.
  useEffect(() => {
    let cancelled = false;
    fetchAccount()
      .then((data) => {
        if (cancelled) return;
        setProfileForm({ username: data.username, email: data.email });
        // Refresh the cached copy too. redux-persist holds whatever shape
        // the user had at their last login, so a field added since then
        // (isAdmin, which decides whether the Store review nav appears)
        // would otherwise stay missing until they logged out and back in.
        dispatch(setCredentials({ user: data }));
      })
      .catch(() => {
        // Fall back silently to whatever redux already has (set below via
        // currentUser) — nothing actionable to show the user here.
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (currentUser && !profileForm.username && !profileForm.email) {
      setProfileForm({ username: currentUser.username, email: currentUser.email });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser]);

  const handleProfileChange = (e) => {
    setProfileForm({ ...profileForm, [e.target.name]: e.target.value });
  };

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    setProfileError(null);
    setProfileSuccess(null);
    setProfileLoading(true);
    try {
      const updated = await updateAccount({ username: profileForm.username });
      dispatch(setCredentials({ user: { ...currentUser, ...updated } }));
      setProfileSuccess("Profile updated.");
    } catch (err) {
      const message =
        err?.response?.data?.message || "Could not update your profile. Please try again.";
      setProfileError(message);
    } finally {
      setProfileLoading(false);
    }
  };

  const handlePasswordChange = (e) => {
    setPasswordForm({ ...passwordForm, [e.target.name]: e.target.value });
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);

    if (passwordForm.password !== passwordForm.passwordConfirmation) {
      setPasswordError("New password and confirmation don't match.");
      return;
    }

    setPasswordLoading(true);
    try {
      await changePassword({
        currentPassword: passwordForm.currentPassword,
        password: passwordForm.password,
      });
      setPasswordSuccess("Password updated. You've been signed out on your other devices.");
      setPasswordForm({ currentPassword: "", password: "", passwordConfirmation: "" });
    } catch (err) {
      const message =
        err?.response?.data?.message || "Could not change your password. Please try again.";
      setPasswordError(message);
    } finally {
      setPasswordLoading(false);
    }
  };

  const openEmailDialog = () => {
    setEmailStep("request");
    setNewEmail("");
    setEmailPassword("");
    setEmailCode("");
    setEmailError(null);
    setEmailOpen(true);
  };

  const closeEmailDialog = () => {
    if (emailLoading) return;
    setEmailOpen(false);
    setEmailPassword("");
  };

  const handleEmailRequest = async (e) => {
    e.preventDefault();
    setEmailError(null);
    setEmailLoading(true);
    try {
      await requestEmailChange({ newEmail, password: emailPassword });
      setEmailPassword("");
      setEmailStep("confirm");
    } catch (err) {
      setEmailError(err?.response?.data?.message || "Could not send the code. Please try again.");
    } finally {
      setEmailLoading(false);
    }
  };

  const handleEmailConfirm = async (e) => {
    e.preventDefault();
    setEmailError(null);
    setEmailLoading(true);
    try {
      const updated = await confirmEmailChange({ newEmail, code: emailCode.trim() });
      dispatch(setCredentials({ user: { ...currentUser, ...updated } }));
      setProfileForm((form) => ({ ...form, email: updated.email }));
      setProfileError(null);
      setProfileSuccess(`Email changed to ${updated.email}.`);
      setEmailOpen(false);
    } catch (err) {
      setEmailError(err?.response?.data?.message || "Could not confirm the code. Please try again.");
    } finally {
      setEmailLoading(false);
    }
  };

  const closeDeleteDialog = () => {
    if (deleteLoading) return; // mid-request: the account may already be gone
    setDeleteOpen(false);
    setDeletePassword("");
    setDeleteConfirmWord("");
    setDeleteError(null);
  };

  const handleDeleteAccount = async () => {
    setDeleteError(null);
    setDeleteLoading(true);
    try {
      await deleteAccount({ password: deletePassword });
      // The server has already cleared the auth cookie, so there's no
      // logoutRequest() to make — only the client's own copy of the
      // session is left to drop. Navigate before clearing, or
      // ProtectedRoute unmounts this component mid-update and the redirect
      // never runs.
      navigate("/", { replace: true });
      dispatch(logout());
    } catch (err) {
      setDeleteError(
        err?.response?.data?.message || "Could not delete your account. Please try again.",
      );
      setDeleteLoading(false);
    }
  };

  const canConfirmDelete =
    deletePassword.length > 0 && deleteConfirmWord.trim() === DELETE_CONFIRMATION_WORD;

  return (
    <Box className="authPage">
      <Box className="authCard" sx={{ maxWidth: 480 }}>
        <Typography variant="h5" gutterBottom>
          Account settings
        </Typography>

        {profileError && (
          <Alert severity="error" sx={{ my: 2 }}>
            {profileError}
          </Alert>
        )}
        {profileSuccess && (
          <Alert severity="success" sx={{ my: 2 }}>
            {profileSuccess}
          </Alert>
        )}

        <form onSubmit={handleProfileSubmit}>
          <TextField
            fullWidth
            margin="normal"
            label="Username"
            name="username"
            value={profileForm.username}
            onChange={handleProfileChange}
            required
          />
          <TextField
            fullWidth
            margin="normal"
            label="Email"
            name="email"
            type="email"
            value={profileForm.email}
            InputProps={{ readOnly: true }}
            helperText="Login codes are sent here."
          />
          <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", mt: 2 }}>
            <Button type="submit" variant="contained" disabled={profileLoading}>
              {profileLoading ? <CircularProgress size={22} /> : "Save changes"}
            </Button>
            <Button variant="outlined" onClick={openEmailDialog}>
              Change email
            </Button>
          </Box>
        </form>

        <Divider sx={{ my: 4 }} />

        <Typography variant="h6" gutterBottom>
          Change password
        </Typography>

        {passwordError && (
          <Alert severity="error" sx={{ my: 2 }}>
            {passwordError}
          </Alert>
        )}
        {passwordSuccess && (
          <Alert severity="success" sx={{ my: 2 }}>
            {passwordSuccess}
          </Alert>
        )}

        <form onSubmit={handlePasswordSubmit}>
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
            disabled={passwordLoading}
          >
            {passwordLoading ? <CircularProgress size={22} /> : "Update password"}
          </Button>
        </form>

        <Divider sx={{ my: 4 }} />

        <Typography variant="h6" gutterBottom>
          Delete account
        </Typography>
        <Typography variant="body2" sx={{ color: "text.secondary", mb: 2 }}>
          Permanently deletes your login, your store profile and your saved payments
          key. This can't be undone. Orders buyers have already placed are kept as
          their purchase record.
        </Typography>
        <Button
          variant="outlined"
          color="error"
          onClick={() => setDeleteOpen(true)}
        >
          Delete my account
        </Button>
      </Box>

      {/* accountDialog (Signup.scss): a Dialog is portalled to <body>,
          outside .authCard, so it needs the card's styles applied itself. */}
      <Dialog
        open={emailOpen}
        onClose={closeEmailDialog}
        fullWidth
        maxWidth="xs"
        PaperProps={{ className: "accountDialog" }}
      >
        <DialogTitle>Change your email</DialogTitle>
        <form onSubmit={emailStep === "request" ? handleEmailRequest : handleEmailConfirm}>
          <DialogContent>
            {emailError && (
              <Alert severity="error" sx={{ mb: 2 }}>
                {emailError}
              </Alert>
            )}

            {emailStep === "request" ? (
              <>
                <DialogContentText sx={{ mb: 1 }}>
                  We'll send a code to the new address. Your email only changes once
                  you enter it.
                </DialogContentText>
                <TextField
                  fullWidth
                  margin="dense"
                  label="New email"
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  autoComplete="email"
                />
                <TextField
                  fullWidth
                  margin="dense"
                  label="Password"
                  type="password"
                  value={emailPassword}
                  onChange={(e) => setEmailPassword(e.target.value)}
                  autoComplete="current-password"
                />
              </>
            ) : (
              <>
                <DialogContentText sx={{ mb: 1 }}>
                  Enter the 6-digit code we sent to {newEmail}. It expires in 10 minutes.
                </DialogContentText>
                <TextField
                  fullWidth
                  margin="dense"
                  label="6-digit code"
                  className="authCodeInput"
                  value={emailCode}
                  onChange={(e) => setEmailCode(e.target.value)}
                  inputProps={{ inputMode: "numeric", autoComplete: "one-time-code", maxLength: 6 }}
                />
              </>
            )}
          </DialogContent>
          <DialogActions>
            <Button onClick={closeEmailDialog} disabled={emailLoading}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="contained"
              disabled={
                emailLoading ||
                (emailStep === "request"
                  ? !newEmail.trim() || !emailPassword
                  : emailCode.trim().length !== 6)
              }
            >
              {emailLoading ? (
                <CircularProgress size={22} />
              ) : emailStep === "request" ? (
                "Send code"
              ) : (
                "Confirm email"
              )}
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      <Dialog
        open={deleteOpen}
        onClose={closeDeleteDialog}
        fullWidth
        maxWidth="xs"
        PaperProps={{ className: "accountDialog" }}
      >
        <DialogTitle>Delete your account?</DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ mb: 2 }}>
            This removes your account, your store profile and your payments key for
            good. There's no way to restore any of it.
          </DialogContentText>

          {deleteError && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {deleteError}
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
            label={`Type ${DELETE_CONFIRMATION_WORD} to confirm`}
            value={deleteConfirmWord}
            onChange={(e) => setDeleteConfirmWord(e.target.value)}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={closeDeleteDialog} disabled={deleteLoading}>
            Cancel
          </Button>
          <Button
            color="error"
            variant="contained"
            onClick={handleDeleteAccount}
            disabled={!canConfirmDelete || deleteLoading}
          >
            {deleteLoading ? <CircularProgress size={22} /> : "Delete account"}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default Profile;
