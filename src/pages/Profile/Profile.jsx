import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  Box,
  Button,
  TextField,
  Typography,
  Alert,
  CircularProgress,
  Divider,
} from "@mui/material";
import { fetchAccount, updateAccount, changePassword } from "../../api/accountApi";
import { setCredentials } from "../../redux/authSlice";
import "../Signup/Signup.scss";

// General account settings — username/email and password. Distinct from
// AccountPayments, which is only about the ivanaservertenant tenant
// payments API key.
const Profile = () => {
  const dispatch = useDispatch();
  const jwt = useSelector((state) => state.auth.jwt);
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

  // Seed the form from the freshest copy of the account rather than
  // whatever's cached in redux from login time — the user may have
  // updated their profile from another session/device since.
  useEffect(() => {
    let cancelled = false;
    fetchAccount(jwt)
      .then((data) => {
        if (!cancelled) {
          setProfileForm({ username: data.username, email: data.email });
        }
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
      const updated = await updateAccount({ jwt, ...profileForm });
      dispatch(setCredentials({ jwt, user: { ...currentUser, ...updated } }));
      setProfileSuccess("Profile updated.");
    } catch (err) {
      const message =
        err?.response?.data?.error?.message ||
        "Could not update your profile. Please try again.";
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
      const { jwt: newJwt, user } = await changePassword({ jwt, ...passwordForm });
      dispatch(setCredentials({ jwt: newJwt, user }));
      setPasswordSuccess("Password updated.");
      setPasswordForm({ currentPassword: "", password: "", passwordConfirmation: "" });
    } catch (err) {
      const message =
        err?.response?.data?.error?.message ||
        "Could not change your password. Please try again.";
      setPasswordError(message);
    } finally {
      setPasswordLoading(false);
    }
  };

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
            onChange={handleProfileChange}
            required
          />
          <Button
            type="submit"
            variant="contained"
            sx={{ mt: 2 }}
            disabled={profileLoading}
          >
            {profileLoading ? <CircularProgress size={22} /> : "Save changes"}
          </Button>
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
      </Box>
    </Box>
  );
};

export default Profile;
