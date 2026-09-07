import React, { useState } from "react";
import { Link } from "react-router-dom";
import {
  Box,
  Button,
  TextField,
  Typography,
  Alert,
  CircularProgress,
  IconButton,
  InputAdornment,
} from "@mui/material";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import VisibilityOffOutlinedIcon from "@mui/icons-material/VisibilityOffOutlined";
import { signup, confirmEmail } from "../../api/authApi";
import "./Signup.scss";

const Signup = () => {
  const [form, setForm] = useState({ username: "", email: "", password: "" });
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  // Login already has this — a typo in a password field is an easy
  // mistake to make on a phone keyboard and an annoying one to debug
  // blind, so hiding it by default with no way to check before
  // submitting was a real gap between the two forms.
  const [showPassword, setShowPassword] = useState(false);
  // Sign-up no longer logs the user in directly — it queues a
  // confirmation code and this flips the card to an inline "enter the
  // code" field, same pattern as Login's post-password step. Deliberately
  // NOT a separate page reached via an emailed link: that meant leaving
  // the app before the buyer had even finished signing up.
  const [submittedEmail, setSubmittedEmail] = useState(null);
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState(null);
  const [confirming, setConfirming] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [resent, setResent] = useState(false);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      await signup(form);
      setSubmittedEmail(form.email);
    } catch (err) {
      const message =
        err?.response?.data?.message ||
        "Could not create your account. Please try again.";
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const handleConfirm = async (e) => {
    e.preventDefault();
    setCodeError(null);
    setConfirming(true);

    try {
      await confirmEmail({ email: submittedEmail, code });
      setConfirmed(true);
    } catch (err) {
      const message =
        err?.response?.data?.message ||
        "This code is invalid or has expired. Please request a new one.";
      setCodeError(message);
    } finally {
      setConfirming(false);
    }
  };

  const handleResend = async () => {
    setCodeError(null);
    setResent(false);
    try {
      await signup(form);
      setResent(true);
      setCode("");
    } catch (err) {
      const message = err?.response?.data?.message || "Could not resend the code. Please try again.";
      setCodeError(message);
    }
  };

  if (submittedEmail) {
    return (
      <Box className="authPage">
        <Box className="authCard">
          <Typography variant="h5" gutterBottom>
            Confirm your email
          </Typography>

          {confirmed ? (
            <>
              <Alert severity="success" sx={{ my: 2 }}>
                Email confirmed. You can now log in.
              </Alert>
              <Typography variant="body2" sx={{ mt: 2 }}>
                <Link to="/login">Log in</Link>
              </Typography>
            </>
          ) : (
            <>
              <Typography variant="body2" color="text.secondary" gutterBottom>
                We sent a 6-digit code to {submittedEmail}. Enter it below to
                finish creating your account.
              </Typography>

              {resent && (
                <Alert severity="success" sx={{ my: 2 }}>
                  A new code is on its way.
                </Alert>
              )}
              {codeError && (
                <Alert severity="error" sx={{ my: 2 }}>
                  {codeError}
                </Alert>
              )}

              <form onSubmit={handleConfirm}>
                <TextField
                  fullWidth
                  margin="normal"
                  className="authCodeInput"
                  label="6-digit code"
                  name="code"
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  slotProps={{ htmlInput: { maxLength: 6 } }}
                  required
                  autoFocus
                />
                <Button
                  fullWidth
                  type="submit"
                  variant="contained"
                  sx={{ mt: 2 }}
                  disabled={confirming || code.length !== 6}
                >
                  {confirming ? <CircularProgress size={22} /> : "Confirm"}
                </Button>
              </form>

              <Typography variant="body2" sx={{ mt: 2 }}>
                Didn't get a code?{" "}
                <Link to="#" onClick={handleResend}>
                  Resend code
                </Link>
              </Typography>
            </>
          )}
        </Box>
      </Box>
    );
  }

  return (
    <Box className="authPage">
      <Box className="authCard">
        <Typography variant="h5" gutterBottom>
          Create your account
        </Typography>
        <Typography variant="body2" color="text.secondary" gutterBottom>
          Sign up first — you'll add your tenant payments API key once
          you're logged in.
        </Typography>

        {error && (
          <Alert severity="error" sx={{ my: 2 }}>
            {error}
          </Alert>
        )}

        <form onSubmit={handleSubmit}>
          <TextField
            fullWidth
            margin="normal"
            label="Username"
            name="username"
            value={form.username}
            onChange={handleChange}
            required
          />
          <TextField
            fullWidth
            margin="normal"
            label="Email"
            name="email"
            type="email"
            value={form.email}
            onChange={handleChange}
            required
          />
          <TextField
            fullWidth
            margin="normal"
            label="Password"
            name="password"
            type={showPassword ? "text" : "password"}
            value={form.password}
            onChange={handleChange}
            required
            slotProps={{
              input: {
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton
                      onClick={() => setShowPassword((prev) => !prev)}
                      edge="end"
                      tabIndex={-1}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? (
                        <VisibilityOffOutlinedIcon fontSize="small" />
                      ) : (
                        <VisibilityOutlinedIcon fontSize="small" />
                      )}
                    </IconButton>
                  </InputAdornment>
                ),
              },
            }}
          />
          <Button
            fullWidth
            type="submit"
            variant="contained"
            sx={{ mt: 2 }}
            disabled={loading}
          >
            {loading ? <CircularProgress size={22} /> : "Sign up"}
          </Button>
        </form>

        <Typography variant="body2" sx={{ mt: 2 }}>
          Already have an account? <Link to="/login">Log in</Link>
        </Typography>
      </Box>
    </Box>
  );
};

export default Signup;
