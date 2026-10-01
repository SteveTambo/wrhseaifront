// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import React, { useState } from "react";
import { useDispatch } from "react-redux";
import { useNavigate, useLocation, Link } from "react-router-dom";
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
import { login, verifyLoginOtp } from "../../api/authApi";
import { setCredentials } from "../../redux/authSlice";
import "../Signup/Signup.scss";
import "./Login.scss";

const Login = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  // Set by ProtectedRoute. A merchant whose session ended mid-task (see
  // lib/sessionExpiry.js) goes back to where they were, not to Payments.
  const location = useLocation();

  const [form, setForm] = useState({ identifier: "", password: "" });
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  // A correct password sends a login code; the cookie is set once it's
  // verified. The code is entered inline so login stays in the app.
  const [codeSent, setCodeSent] = useState(false);
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState(null);
  const [verifying, setVerifying] = useState(false);
  const [resent, setResent] = useState(false);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      await login(form);
      setCodeSent(true);
    } catch (err) {
      const message =
        err?.response?.data?.message ||
        "Could not log in. Check your username/email and password.";
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async (e) => {
    e.preventDefault();
    setCodeError(null);
    setVerifying(true);

    try {
      const user = await verifyLoginOtp({ identifier: form.identifier, code });
      dispatch(setCredentials({ user }));
      const destination = location.state?.from;
      navigate(
        destination
          ? `${destination.pathname}${destination.search || ""}${destination.hash || ""}`
          : "/account/payments",
        { replace: true },
      );
    } catch (err) {
      const message =
        err?.response?.data?.message ||
        "This code is invalid or has expired. Please request a new one.";
      setCodeError(message);
    } finally {
      setVerifying(false);
    }
  };

  // Links to "#" would navigate, and the new history entry drops
  // location.state.from, so a resend sent the user to Payments afterwards.
  const handleResend = async (e) => {
    e?.preventDefault();
    setCodeError(null);
    setResent(false);
    try {
      await login(form);
      setResent(true);
      setCode("");
    } catch (err) {
      const message =
        err?.response?.data?.message ||
        "Could not resend the code. Please try again.";
      setCodeError(message);
    }
  };

  if (codeSent) {
    return (
      <Box className="loginPage">
        <Box className="loginBrandPanel">
          <Typography className="loginBrandWordmark">WRHSE</Typography>
          <Typography className="loginBrandTagline">
            A Web3 pop-up marketplace built on Solana. Open a pop-up store, sell
            across fashion, merchandise, accessories, beauty, food and events,
            publicly or privately. Get paid directly in USDC.
          </Typography>
          <Typography className="loginBrandFootnote">
            Powered by IVANA Engine
          </Typography>
        </Box>
        <Box className="loginFormPanel">
          <Box className="authCard">
            <Typography variant="h5" gutterBottom>
              Enter your code
            </Typography>
            <Typography variant="body2" color="text.secondary" gutterBottom>
              We sent a 6-digit code to the email on that account.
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

            <form onSubmit={handleVerify}>
              <TextField
                fullWidth
                margin="normal"
                className="authCodeInput"
                label="6-digit code"
                name="code"
                value={code}
                onChange={(e) =>
                  setCode(e.target.value.replace(/\D/g, "").slice(0, 6))
                }
                inputMode="numeric"
                autoComplete="one-time-code"
                slotProps={{ htmlInput: { maxLength: 6 } }}
                required
                // Move focus to the code field when this step appears.
                // eslint-disable-next-line jsx-a11y/no-autofocus
                autoFocus
              />
              <Button
                fullWidth
                type="submit"
                variant="contained"
                sx={{ mt: 2 }}
                disabled={verifying || code.length !== 6}
              >
                {verifying ? <CircularProgress size={22} /> : "Verify"}
              </Button>
            </form>

            <Typography variant="body2" sx={{ mt: 2 }}>
              Didn't get a code?{" "}
              <Link to="#" onClick={handleResend}>
                Resend code
              </Link>
            </Typography>
            <Typography variant="body2" sx={{ mt: 1 }}>
              <Link
                to="/login"
                onClick={(e) => {
                  e.preventDefault();
                  setCodeSent(false);
                }}
              >
                Back to log in
              </Link>
            </Typography>
          </Box>
        </Box>
      </Box>
    );
  }

  return (
    <Box className="loginPage">
      <Box className="loginBrandPanel">
        <Typography className="loginBrandWordmark">WRHSE</Typography>
        <Typography className="loginBrandTagline">
          A Web3 pop-up marketplace built on Solana. Open a pop-up store, sell
          across fashion, merchandise, accessories, beauty, food and events,
          publicly or privately. Get paid directly in USDC.
        </Typography>
        <Typography className="loginBrandFootnote">
          Powered by IVANA Engine
        </Typography>
      </Box>

      <Box className="loginFormPanel">
        <Box className="authCard">
          <Typography variant="h5" gutterBottom>
            Log in
          </Typography>

          {/* Set by ResetPassword after a successful reset. */}
          {location.state?.message && !error && (
            <Alert severity="success" sx={{ my: 2 }}>
              {location.state.message}
            </Alert>
          )}
          {error && (
            <Alert severity="error" sx={{ my: 2 }}>
              {error}
            </Alert>
          )}

          <form onSubmit={handleSubmit}>
            <TextField
              fullWidth
              margin="normal"
              label="Username or email"
              name="identifier"
              value={form.identifier}
              onChange={handleChange}
              slotProps={{ inputLabel: { shrink: true } }}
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
                inputLabel: { shrink: true },
                input: {
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton
                        onClick={() => setShowPassword((prev) => !prev)}
                        edge="end"
                        tabIndex={-1}
                        aria-label={
                          showPassword ? "Hide password" : "Show password"
                        }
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
            <Typography variant="body2" align="right" sx={{ mt: 0.5 }}>
              <Link to="/forgot-password">Forgot your password?</Link>
            </Typography>
            <Button
              fullWidth
              type="submit"
              variant="contained"
              sx={{ mt: 2 }}
              disabled={loading}
            >
              {loading ? <CircularProgress size={22} /> : "Log in"}
            </Button>
          </form>

          <Typography variant="body2" sx={{ mt: 2 }}>
            Need an account? <Link to="/signup">Sign up</Link>
          </Typography>
        </Box>
      </Box>
    </Box>
  );
};

export default Login;
